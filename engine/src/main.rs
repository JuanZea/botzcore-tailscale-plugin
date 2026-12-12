//! This plugin's part on a machine: a program the engine of botzcore starts beside itself, which asks the Tailscale of
//! that machine how it stands and has it carry what reaches it over the person's tailnet to the engine's door.
//!
//! The door (engine/src/server/routing.rs, in botzcore) is a port of the engine's apart from its own, where everything
//! is taken to be from afar and has to show botzcore's word: it is what is carried there, never the engine's own port,
//! which lets in whatever is on its machine. `tailscale serve` does the carrying, over HTTPS with the certificate of
//! the machine's name in the tailnet, at the same port number as the door: one for each machine, and nothing else of
//! the person's is served there.
//!
//! It is told one thing at a time (`kit.tell`):
//!   - `{"do":"look"}`: how Tailscale stands on this machine;
//!   - `{"do":"serve","port":n}`: carry the tailnet's `https://<name>:n` to the door on `n`, and say that address;
//!   - `{"do":"unserve","port":n}`: stop carrying it.
//!
//! What goes wrong is answered as `{"wrong": "…"}`, in words for the person, and where Tailscale says something must
//! be turned on in the tailnet first, with where (`enable`).

use std::{
    io::Read,
    path::PathBuf,
    process::{Command, Stdio},
    thread,
    time::{Duration, Instant},
};

use botzcore_plugin::{Value, json};

/// How long Tailscale is given to answer. Where serving needs something turned on in the tailnet first, it says where
/// and waits for it: it is not waited on past this.
const PATIENCE: Duration = Duration::from_secs(20);

/// Where Tailscale's command is, as it is installed on each system: on the PATH where it is there, and otherwise where
/// its app keeps it. Under WSL, the one of Windows, which is where it runs there.
fn tailscale() -> Option<PathBuf> {
    let found = |path: &str| Some(PathBuf::from(path)).filter(|path| path.exists());
    let on_path = std::env::var_os("PATH").and_then(|paths| {
        std::env::split_paths(&paths).find_map(|folder| ["tailscale", "tailscale.exe"].into_iter().map(|name| folder.join(name)).find(|path| path.is_file()))
    });
    on_path
        .or_else(|| found("/Applications/Tailscale.app/Contents/MacOS/Tailscale"))
        .or_else(|| found(r"C:\Program Files\Tailscale\tailscale.exe"))
        .or_else(|| found("/mnt/c/Program Files/Tailscale/tailscale.exe"))
}

/// What Tailscale answered: whether it says it did it, and what it wrote.
struct Ran {
    well: bool,
    said: String,
}

/// Runs Tailscale with those words, for no longer than it is given.
fn run(words: &[&str]) -> Result<Ran, String> {
    let program = tailscale().ok_or("Tailscale no está instalado en esta máquina.")?;
    let mut child = Command::new(program)
        .args(words)
        // On macOS the app's own binary is also its command, and it tells which to be by the terminal it finds: run
        // from the engine there is none, so it would try to open its window and fail. This tells it to be the command.
        .env("TAILSCALE_BE_CLI", "1")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|wrong| format!("Tailscale no arrancó en esta máquina: {wrong}"))?;
    let read = |from: Option<Box<dyn Read + Send>>| {
        thread::spawn(move || {
            let mut said = String::new();
            if let Some(mut from) = from {
                let _ = from.read_to_string(&mut said);
            }
            said
        })
    };
    let out = read(child.stdout.take().map(|out| Box::new(out) as Box<dyn Read + Send>));
    let err = read(child.stderr.take().map(|err| Box::new(err) as Box<dyn Read + Send>));
    let began = Instant::now();
    let well = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status.success(),
            Ok(None) if began.elapsed() < PATIENCE => thread::sleep(Duration::from_millis(100)),
            // Waiting on something: what it said of what is told on the way out.
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                break false;
            }
        }
    };
    let said = format!("{}{}", out.join().unwrap_or_default(), err.join().unwrap_or_default());
    Ok(Ran { well, said })
}

/// The first address of Tailscale's own that it says, where it says one: where something is to be turned on.
fn enable(said: &str) -> Option<String> {
    said.split_whitespace().find(|word| word.starts_with("https://login.tailscale.com/")).map(str::to_owned)
}

/// What it wrote, trimmed, as a reason for the person.
fn wrong(said: &str, otherwise: &str) -> Value {
    let said = said.trim();
    let reason = if said.is_empty() { otherwise.to_owned() } else { said.chars().take(600).collect() };
    match enable(said) {
        Some(enable) => json!({ "wrong": reason, "enable": enable }),
        None => json!({ "wrong": reason }),
    }
}

/// How Tailscale stands on this machine, as `tailscale status --json` says it.
fn look() -> Value {
    let ran = match run(&["status", "--json"]) {
        Ok(ran) => ran,
        Err(why) => return json!({ "found": false, "wrong": why }),
    };
    // It answers its status, as JSON, also where it is not connected, and with a failure then.
    let Ok(status) = serde_json::from_str::<Value>(&ran.said[ran.said.find('{').unwrap_or(0)..]) else {
        return json!({ "found": true, "running": false, "wrong": ran.said.trim() });
    };
    let text = |at: &str| status.pointer(at).and_then(Value::as_str).map(str::to_owned);
    let name = text("/Self/DNSName").map(|name| name.trim_end_matches('.').to_owned()).filter(|name| !name.is_empty());
    let https = status.get("CertDomains").and_then(Value::as_array).is_some_and(|domains| !domains.is_empty());
    json!({
        "found": true,
        "running": text("/BackendState").as_deref() == Some("Running"),
        "state": text("/BackendState"),
        "name": name,
        "tailnet": text("/CurrentTailnet/Name"),
        "magic": status.pointer("/CurrentTailnet/MagicDNSEnabled").and_then(Value::as_bool).unwrap_or(false),
        "https": https,
        "version": text("/Version"),
    })
}

/// The port it is told, where it is one.
fn port_of(said: &Value) -> Option<u16> {
    said.get("port").and_then(Value::as_u64).and_then(|port| u16::try_from(port).ok()).filter(|port| *port != 0)
}

/// Has Tailscale carry `https://<name>:<port>` on the tailnet to the door on that port, and says that address.
fn serve(port: u16) -> Value {
    let looked = look();
    let Some(name) = looked.get("name").and_then(Value::as_str).map(str::to_owned) else {
        return json!({ "wrong": "Esta máquina no está conectada a tu tailnet." });
    };
    let to = format!("http://127.0.0.1:{port}");
    let at = format!("--https={port}");
    match run(&["serve", "--bg", &at, &to]) {
        Ok(Ran { well: true, .. }) => json!({ "url": format!("https://{name}:{port}") }),
        Ok(Ran { said, .. }) => wrong(&said, "Tailscale no pudo publicar la puerta de esta máquina."),
        Err(why) => json!({ "wrong": why }),
    }
}

/// Has Tailscale stop carrying that port.
fn unserve(port: u16) -> Value {
    let at = format!("--https={port}");
    match run(&["serve", &at, "off"]) {
        Ok(Ran { well: true, .. }) => json!({ "off": true }),
        // Where it was carrying nothing there, there is nothing to stop.
        Ok(Ran { said, .. }) if said.contains("not found") || said.contains("does not exist") => json!({ "off": true }),
        Ok(Ran { said, .. }) => wrong(&said, "Tailscale no pudo dejar de publicar la puerta de esta máquina."),
        Err(why) => json!({ "wrong": why }),
    }
}

fn answer(said: Value) -> Value {
    match (said.get("do").and_then(Value::as_str), port_of(&said)) {
        (Some("look"), _) => look(),
        (Some("serve"), Some(port)) => serve(port),
        (Some("unserve"), Some(port)) => unserve(port),
        _ => json!({ "wrong": "No sé hacer eso." }),
    }
}

fn main() {
    botzcore_plugin::serve(answer);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn where_to_turn_something_on_is_read_from_what_it_says() {
        let said = "Serve is not enabled on your tailnet.\nTo enable, visit:\n\n         https://login.tailscale.com/f/serve?node=abc123\n";
        assert_eq!(enable(said).as_deref(), Some("https://login.tailscale.com/f/serve?node=abc123"));
        assert_eq!(wrong(said, "x")["enable"], "https://login.tailscale.com/f/serve?node=abc123");
        assert_eq!(enable("error: something else"), None);
        assert_eq!(wrong("  ", "otherwise")["wrong"], "otherwise");
    }

    #[test]
    fn only_a_port_is_served() {
        assert_eq!(port_of(&json!({ "port": 47071 })), Some(47071));
        for unfit in [json!({}), json!({ "port": 0 }), json!({ "port": 70000 }), json!({ "port": "1" })] {
            assert_eq!(port_of(&unfit), None, "{unfit}");
        }
        assert_eq!(answer(json!({ "do": "serve" }))["wrong"], "No sé hacer eso.");
        assert_eq!(answer(json!({ "do": "nothing" }))["wrong"], "No sé hacer eso.");
    }
}
