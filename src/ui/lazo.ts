// Lazo manual: rodear el objeto con el dedo.
import { abreImagen } from '../foto/entrada';
import { h } from './dom';
export async function lazo(b: Blob): Promise<[number, number][] | null> {
  const img = await abreImagen(b);
  return new Promise(ok => {
    const k = Math.min((innerWidth - 24) / img.width, (innerHeight - 150) / img.height),
      c = h('canvas', {
        width: Math.round(img.width * k * 2),
        height: Math.round(img.height * k * 2),
        style: `width:${img.width * k}px;height:${img.height * k}px;touch-action:none;cursor:crosshair`,
      });
    const x = c.getContext('2d')!;
    let p: [number, number][] = [];
    const pinta = () => {
      x.drawImage(img, 0, 0, c.width, c.height);
      if (p.length < 2) return;
      x.beginPath();
      x.rect(0, 0, c.width, c.height);
      p.forEach(([u, v], i) => (i ? x.lineTo(u * c.width, v * c.height) : x.moveTo(u * c.width, v * c.height)));
      x.closePath();
      x.fillStyle = 'rgba(30,24,20,.5)';
      x.fill('evenodd');
      x.lineWidth = 5;
      x.strokeStyle = '#fff';
      x.stroke();
      x.lineWidth = 2.5;
      x.strokeStyle = '#c5121f';
      x.stroke();
    };
    const pto = (e: PointerEvent): [number, number] => {
      const r = c.getBoundingClientRect();
      return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
    };
    c.onpointerdown = e => {
      c.setPointerCapture(e.pointerId);
      p = [pto(e)];
    };
    c.onpointermove = e => {
      if (e.buttons && p.length) {
        p.push(pto(e));
        pinta();
        vale.disabled = p.length < 12;
      }
    };
    const sal = (v: [number, number][] | null) => {
      d.close();
      d.remove();
      ok(v);
    };
    const vale = h('button', { type: 'button', class: 'boton fuerte', disabled: true, onclick: () => sal(p) }, 'Recortar');
    const d = h(
      'dialog',
      { class: 'lazo', 'aria-label': 'Recortar a mano' },
      h('p', {}, 'Rodea el objeto de una pasada.'),
      c,
      h('div', { class: 'fila' }, h('button', { type: 'button', class: 'boton', onclick: () => sal(null) }, 'Dejarlo'), vale),
    );
    d.addEventListener('cancel', e => {
      e.preventDefault();
      sal(null);
    });
    document.body.append(d);
    d.showModal();
    pinta();
  });
}
