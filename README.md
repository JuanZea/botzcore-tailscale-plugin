# botzcore-tailscale-plugin

El plugin «Tailscale» de botzcore: une las máquinas de la persona por su tailnet, para que sus páginas les hablen
directo, sin dar la vuelta por la nube de botzcore, y por la nube solo cuando la tailnet no llega.

## Cómo funciona

Conectar una máquina son tres pasos, cada uno donde le toca:

1. **botzcore abre la puerta del motor** de esa máquina (`kit.routes.door`): un puerto suyo, aparte del de siempre,
   donde todo se trata como venido de lejos y tiene que traer la prueba firmada de botzcore. Es lo único que se
   publica: el puerto de siempre deja entrar sin prueba a lo que está en su máquina, y publicarlo abriría el motor a
   toda la tailnet.
2. **Su programa de máquina** (`engine/`) le pide a Tailscale que lleve `https://<máquina>.<tailnet>.ts.net:<puerto>`
   a esa puerta, con `tailscale serve` (solo para la tailnet, nunca a internet). Usa el mismo número de puerto que la
   puerta, así que cada máquina tiene el suyo y no choca con nada de la persona.
3. **botzcore apunta esa dirección** (`kit.routes.settle`). El motor la dice a la nube con cada pase, y las páginas de
   la persona la prueban antes que la línea de la nube.

Hace falta, en la tailnet, MagicDNS y los certificados HTTPS (la página es `https://` y no puede hablar con algo que
no lo sea). Si faltan, su página lo dice con el enlace para activarlos.

**Su página** (`ui.ts`) enseña cada máquina que contesta ahora, cómo está Tailscale en ella y si va directa, y
la conecta o desconecta. Lleva el aspecto de Tailscale; en su recuadro entre los plugins, solo una línea.

## Órdenes

Con el CLI de botzcore (`@botzcore/cli`, desde 0.6.0, que trae `kit.routes`):

| Orden | Qué hace |
|---|---|
| `bun run dev` | Lo sirve en `http://localhost:4747` para probarlo en el botzcore local |
| `bun run check` | Su `plugin.json`, los tipos y las pruebas del programa |
| `bun run pack` | Lo deja en `dist/` como se publica, con el programa de esta máquina |

Publicar: subir `version` en `plugin.json` y empujar el tag `v<versión>`. El workflow compila el programa para los
cuatro sistemas y lo deja todo en el release. 
