import type { Kit, Machine, Parts, Route } from '@botzcore/cli/kit';

// This plugin's part for the page: in its box among the plugins, how many of the person's machines are reached
// directly; and on its own page, each machine that answers now, how Tailscale stands on it, and connecting it or not.
// Its own page wears Tailscale's look, not botzcore's (`look`, below): only the line in its box is dressed as the rest.
//
// Connecting a machine is three steps, each where it belongs: botzcore opens that machine's door (`kit.routes.door`), a
// port where all that comes is taken to be from afar and has to show botzcore's word; this plugin's program on that
// machine has Tailscale carry the tailnet's https://<machine>:<port> there (`serve`, engine/src/main.rs); and botzcore
// writes that address down (`kit.routes.settle`), which its person's pages try before botzcore's line from then on.

/** How Tailscale stands on a machine, as this plugin's program there says. */
type Stood = { found?: boolean; running?: boolean; state?: string; name?: string; tailnet?: string; https?: boolean; wrong?: string };
/** What it answered to being told to serve or stop. */
type Served = { url?: string; off?: boolean; wrong?: string; enable?: string };

type Of = { machine: Machine; stood?: Stood; route?: Route; problem?: string; enable?: string; busy?: boolean };

type Child = Node | string | false | undefined;
/** Makes an element, with what it is told of itself and what goes in it. */
function el<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, said: Omit<Partial<HTMLElementTagNameMap[Tag]>, 'style'> & { style?: string } = {} as never, ...children: Child[]): HTMLElementTagNameMap[Tag] {
	const { style, ...rest } = said as { style?: string };
	const made = Object.assign(document.createElement(tag), rest);
	if (style) made.setAttribute('style', style);
	for (const child of children) if (child !== false && child !== undefined) made.append(child);
	return made;
}

const reason = (wrong: unknown) => (wrong instanceof Error ? wrong.message : String(wrong));

/** How Tailscale stands on that machine, asked of this plugin's program there. */
const stands = (kit: Kit, machine: string): Promise<Stood> => kit.tell(machine, { do: 'look' }).then((said) => said as Stood);

/** How each machine that answers now is reached. */
const routes = (kit: Kit) => Promise.all(kit.machines().map((machine) => kit.routes.look(machine.id).catch(() => undefined)));

const muted = 'color: var(--color-muted); font-size: 0.8125rem; line-height: 1.5;';

/** In its box among the plugins: how many of the machines that answer now are reached directly, in a line. */
function tile(into: HTMLElement, kit: Kit) {
	const line = el('p', { style: muted }, 'Mirando…');
	into.append(line);
	let gone = false;
	void routes(kit).then((all) => {
		if (gone) return;
		const direct = all.filter((route) => route?.url).length;
		line.textContent = !all.length ? 'Ninguna de tus máquinas contesta ahora.' : !direct ? 'Sin conectar' : `Directo en ${direct} de ${all.length} ${all.length === 1 ? 'máquina' : 'máquinas'}`;
	});
	return () => void (gone = true);
}

const dark = '--ts-bg: #18181b; --ts-card: #232326; --ts-line: #3a3a3f; --ts-ink: #f4f4f5; --ts-muted: #a1a1aa; --ts-button: #f4f4f5; --ts-button-ink: #18181b; --ts-soft: #2c2c30; --ts-warn: #3a2f1c; --ts-red: #f87171;';
const look = `
.ts { --ts-bg: #f7f7f6; --ts-card: #fff; --ts-line: #e4e4e2; --ts-ink: #1f1e1e; --ts-muted: #6b6b6b; --ts-button: #1f1e1e; --ts-button-ink: #fff; --ts-soft: #f1f1ef; --ts-warn: #fdf4e3; --ts-green: #22a06b; --ts-red: #c0362c; --ts-link: #4b70cc;
	flex: 1; display: flex; flex-direction: column; background: var(--ts-bg); color: var(--ts-ink); font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 0.875rem; line-height: 1.5; }
html[data-theme='dark'] .ts { ${dark} }
@media (prefers-color-scheme: dark) { html:not([data-theme='light']) .ts { ${dark} } }
.ts-top { display: flex; align-items: center; gap: 0.625rem; padding: 0.875rem 1.5rem; background: var(--ts-card); border-bottom: 1px solid var(--ts-line); }
.ts-top svg { width: 1.75rem; height: 1.75rem; flex: none; color: var(--ts-ink); }
.ts-word { font-weight: 700; font-size: 1.0625rem; letter-spacing: -0.01em; }
.ts-top .ts-link { margin-left: auto; }
.ts-main { width: 100%; max-width: 46rem; margin: 0 auto; padding: 1.75rem 1.5rem 3rem; display: flex; flex-direction: column; gap: 1rem; }
.ts-title { font-size: 1.5rem; font-weight: 600; line-height: 1.25; letter-spacing: -0.015em; }
.ts-muted { color: var(--ts-muted); }
.ts-small { color: var(--ts-muted); font-size: 0.8125rem; }
.ts-card { background: var(--ts-card); border: 1px solid var(--ts-line); border-radius: 0.625rem; padding: 1rem 1.25rem; display: flex; flex-direction: column; gap: 0.5rem; transition: opacity 160ms; }
.ts-card.ts-busy { opacity: 0.7; }
.ts-head { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.ts-name { font-size: 1rem; font-weight: 600; }
.ts-here { font-size: 0.75rem; color: var(--ts-muted); }
.ts-head .ts-button { margin-left: auto; }
.ts-link { color: var(--ts-link); font-weight: 500; text-decoration: none; }
.ts-link:hover { text-decoration: underline; }
.ts-button { display: inline-flex; align-items: center; justify-content: center; padding: 0.4375rem 0.875rem; border: 1px solid var(--ts-button); border-radius: 0.375rem; background: var(--ts-button); color: var(--ts-button-ink); font: inherit; font-weight: 600; cursor: pointer; transition: background-color 160ms, border-color 160ms, color 160ms, opacity 160ms; }
.ts-button:hover:not(:disabled) { opacity: 0.85; }
.ts-button:focus-visible { outline: 2px solid var(--ts-link); outline-offset: 2px; }
.ts-button:disabled { opacity: 0.45; cursor: not-allowed; }
.ts-button.ts-plain { background: transparent; color: var(--ts-ink); border-color: var(--ts-line); }
.ts-button.ts-plain:hover:not(:disabled) { background: var(--ts-soft); opacity: 1; }
.ts-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.8125rem; word-break: break-all; }
.ts-alert { padding: 0.625rem 0.875rem; border-radius: 0.375rem; background: var(--ts-warn); font-size: 0.8125rem; }
.ts-alert.ts-wrong { color: var(--ts-red); }
.ts-pill { display: inline-flex; align-items: center; gap: 0.375rem; padding: 0.0625rem 0.5rem; border: 1px solid var(--ts-line); border-radius: 999px; font-size: 0.75rem; font-weight: 500; }
.ts-pill::before { content: ''; width: 0.4375rem; height: 0.4375rem; border-radius: 50%; background: var(--ts-muted); }
.ts-pill.ts-on::before { background: var(--ts-green); }
`;
/** Tailscale's mark, the dots of icon.svg without its tile: inline, in the page's own colour, which follows its theme. */
const mark = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="4" cy="4" r="2.4" opacity=".25"/><circle cx="12" cy="4" r="2.4" opacity=".25"/><circle cx="20" cy="4" r="2.4" opacity=".25"/><circle cx="4" cy="12" r="2.4"/><circle cx="12" cy="12" r="2.4"/><circle cx="20" cy="12" r="2.4"/><circle cx="4" cy="20" r="2.4" opacity=".25"/><circle cx="12" cy="20" r="2.4"/><circle cx="20" cy="20" r="2.4" opacity=".25"/></svg>`;

/** Its own page: the whole of it under botzcore's bar, in Tailscale's look. */
function page(into: HTMLElement, kit: Kit) {
	const box = el('main', { className: 'ts-main' });
	const logo = el('span', { style: 'display: contents;' });
	logo.innerHTML = mark;
	const top = el('header', { className: 'ts-top' }, logo, el('span', { className: 'ts-word' }, 'Tailscale'), el('a', { className: 'ts-link', href: 'https://login.tailscale.com/admin/machines', target: '_blank', rel: 'noreferrer' }, 'Abrir tu consola ↗'));
	into.append(el('div', { className: 'ts' }, el('style', {}, look), top, box));
	let gone = false;
	let all: Of[] = kit.machines().map((machine) => ({ machine }));

	const link = (href: string, text: string) => el('a', { className: 'ts-link', href, target: '_blank', rel: 'noreferrer' }, text);

	/** What stops a machine from being connected, said for the person; nothing, where nothing does. */
	function stopping({ stood }: Of): Child {
		if (!stood) return 'Mirando cómo está…';
		// Its program could not be asked: nothing is known of Tailscale there, and why is said below it.
		if (stood.wrong && stood.found === undefined) return 'No se pudo preguntar a esta máquina cómo está Tailscale.';
		if (stood.found === false) return el('span', {}, 'Tailscale no está instalado en esta máquina. ', link('https://tailscale.com/download', 'Instálalo ↗'));
		// It answered something that is not its status: what it said is below, and it does not say Tailscale is off.
		if (!stood.running && !stood.state) return 'Tailscale no contestó cómo está en esta máquina.';
		if (!stood.running) return `Tailscale está ${stood.state === 'NeedsLogin' ? 'sin iniciar sesión' : 'apagado'} en esta máquina.`;
		if (!stood.name) return 'Esta máquina no tiene nombre en tu tailnet.';
		if (!stood.https) return el('span', {}, 'Tu tailnet no tiene activados los certificados HTTPS, que hacen falta para que botzcore llegue a ella. ', link('https://login.tailscale.com/admin/dns', 'Actívalos ↗'));
		return undefined;
	}

	function card(of: Of): HTMLElement {
		const { machine, stood, route } = of;
		const direct = !!route?.url;
		const stops = stopping(of);
		const pill = el('span', { className: `ts-pill${direct ? ' ts-on' : ''}` }, direct ? 'Directo' : 'Por botzcore');
		const action = direct
			? el('button', { type: 'button', className: 'ts-button ts-plain', disabled: !!of.busy, onclick: () => void disconnect(of) }, 'Desconectar')
			: el('button', { type: 'button', className: 'ts-button', disabled: !!of.busy || !!stops, onclick: () => void connect(of) }, of.busy ? 'Conectando…' : 'Conectar directo');
		return el(
			'section',
			{ className: `ts-card${of.busy ? ' ts-busy' : ''}` },
			el('div', { className: 'ts-head' }, el('span', { className: 'ts-name' }, machine.name), machine.here && el('span', { className: 'ts-here' }, 'esta'), pill, action),
			direct
				? el('p', { className: 'ts-small' }, 'Se llega a ella por ', el('span', { className: 'ts-mono' }, route!.url!))
				: stood?.name && !stops && el('p', { className: 'ts-small' }, 'En tu tailnet es ', el('span', { className: 'ts-mono' }, stood.name)),
			!direct && stops && el('p', { className: 'ts-small' }, stops),
			of.problem && el('p', { className: 'ts-alert ts-wrong' }, of.problem, of.enable && el('span', {}, ' ', link(of.enable, 'Actívalo en Tailscale ↗')))
		);
	}

	function draw() {
		if (gone) return;
		const parts: Child[] = [
			el('h1', { className: 'ts-title' }, 'Tus máquinas, directo por tu tailnet'),
			el(
				'p',
				{ className: 'ts-muted' },
				'Hoy, cuando abres botzcore lejos de una máquina, lo que le dices viaja por la nube de botzcore. Conectada aquí, tus páginas le hablan directo por tu tailnet, más rápido, y por la nube solo cuando la tailnet no llega. botzcore sigue diciendo quién entra: lo que cambia es por dónde viaja.'
			),
			...(all.length ? all.map(card) : [el('section', { className: 'ts-card' }, el('p', { className: 'ts-small' }, 'Ninguna de tus máquinas contesta ahora. Enciende una y vuelve aquí.'))]),
			el('p', { className: 'ts-small' }, 'Solo salen las máquinas que contestan ahora. Cada una se publica en tu tailnet con ', el('span', { className: 'ts-mono' }, 'tailscale serve'), ', solo para tus equipos: nada sale a internet.')
		];
		box.replaceChildren(...parts.filter((part): part is Node | string => !!part));
	}

	/** Asks again how one machine stands, and how it is reached. */
	async function refresh(of: Of) {
		const [stood, route] = await Promise.all([stands(kit, of.machine.id).catch((wrong) => ({ found: undefined, wrong: reason(wrong) }) as Stood), kit.routes.look(of.machine.id).catch(() => undefined)]);
		of.stood = stood;
		of.route = route;
		if (stood.wrong && stood.found !== false) of.problem = stood.wrong;
		draw();
	}

	async function connect(of: Of) {
		of.busy = true;
		of.problem = of.enable = undefined;
		draw();
		try {
			const door = await kit.routes.door(of.machine.id);
			if (!door.port) throw new Error('botzcore no abrió la puerta de esa máquina.');
			const served = (await kit.tell(of.machine.id, { do: 'serve', port: door.port })) as Served;
			if (!served.url) {
				of.problem = served.wrong ?? 'Tailscale no pudo publicar esa máquina.';
				of.enable = served.enable;
				return;
			}
			of.route = await kit.routes.settle(of.machine.id, served.url);
		} catch (wrong) {
			of.problem = reason(wrong);
		} finally {
			of.busy = false;
			draw();
		}
	}

	async function disconnect(of: Of) {
		of.busy = true;
		of.problem = of.enable = undefined;
		draw();
		try {
			const port = of.route?.port;
			// What Tailscale carried there goes first: a door left carried to with nothing written down of it is of no use.
			if (port) {
				const served = (await kit.tell(of.machine.id, { do: 'unserve', port })) as Served;
				if (!served.off) of.problem = served.wrong;
			}
			of.route = await kit.routes.unsettle(of.machine.id);
		} catch (wrong) {
			of.problem = reason(wrong);
		} finally {
			of.busy = false;
			draw();
		}
	}

	draw();
	for (const of of all) void refresh(of);
	return () => {
		gone = true;
		all = [];
	};
}

export default { tile, page } satisfies Parts;
