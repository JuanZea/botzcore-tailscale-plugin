//! This plugin's part on a machine: a program the engine of botzcore starts beside itself. It is written one line of
//! JSON for each thing the page's part says (`kit.tell`), and answers with one line. What is said is the plugin's own.

use botzcore_plugin::{Value, json};

fn answer(said: Value) -> Value {
    json!({ "echo": said, "from": botzcore_plugin::botzcore() })
}

fn main() {
    botzcore_plugin::serve(answer);
}
