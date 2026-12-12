import type { Kit, Parts } from '@botzcore/cli/kit';

// This plugin's part for the page: its box among the plugins (`tile`) and its whole page (`page`). Each is given a
// box of its own to draw in and the kit, and gives back what undoes what it did. Dressed with what botzcore's page
// already has (its `settings-*` classes and its tokens), it looks like the rest.

const tile = (into: HTMLElement, kit: Kit) => {
	const said = Object.assign(document.createElement('p'), { className: 'settings-note', textContent: `Hola desde ${kit.plugin.name}.` });
	into.append(said);
	return () => said.remove();
};

const page = (into: HTMLElement, kit: Kit) => {
	const back = Object.assign(document.createElement('button'), { type: 'button', className: 'settings-button', textContent: 'Volver' });
	back.onclick = () => kit.close();
	into.append(back);
	return () => back.remove();
};

export default { tile, page } satisfies Parts;
