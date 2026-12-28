# Diseño

## Qué sale de cada referencia

| Referencia | Decisión concreta |
|---|---|
| Imagen principal | El motivo se ancla siempre a un borde o esquina de la foto, con entre un tercio y dos tercios fuera. Hebra gruesa (0,46 de celda), roja por defecto. Las cruces vecinas se tocan. Los extremos se oscurecen al hundirse. |
| Villasana, rayos | Forma «hebra larga»: todas las líneas nacen de un punto importante de la foto y cruzan hasta la tela. |
| Villasana, triángulos | Variante de hebra larga en red de triángulos, con algunos rellenos de puntada paralela. |
| Villasana, chaquetas y cuellos | «Relleno paralelo» a dos o tres colores alternados, con hueco entre hebras para que respire la foto. |
| Villasana, flecos y madejas sueltas | El hilo de «lo quiero» no es un adorno pequeño: sale de la última puntada, baja más allá de la foto y se enrosca sobre la tela. |
| Villasana, hilvanes en arco | Las cosas vecinas se unen con hilván curvo, no con una línea recta. |
| Villasana, color | Combinaciones de 3 a 5 hilos muy saturados sobre blanco y negro. Nada de tonos pastel. |
| Duque, ventanas separadas | «Cruz con color de la foto» en fila de ventanas, en banda o en diagonal. |
| Duque, retrato en blanco y negro con hilo de color | Sobre una foto en blanco y negro, el bloque se cose con los **colores originales**: la puntada enseña el color real de la cosa. |
| Duque, nadadora | El borde del bloque se deshace en cruces sueltas en vez de cortar en seco. |
| Duque, margen blanco | La foto es una copia en papel con margen y perforaciones visibles. |
| Duque, sobres de semillas | Tickets y etiquetas también se cosen: las puntadas pasan por encima de ellos. |
| Diane Meyer | El bloque puede ocupar una franja entera de la foto; se limita a unos 14 hilos para que se lea como bordado y no como píxeles. |
| Letras de la referencia | Cursiva inglesa propia de un trazo, en cruces. Cada palabra va en un borde distinto de la foto, medio dentro y medio fuera. |
| Arte con puntos de texto (emojicombos) | Símbolos ornamentales cosidos a punto atrás: volutas que se afinan, rosas de arcos, estrellas huecas y finales en puntitos. Sin equis, para que la línea se lea seguida. |
| Selvedge | Hebras con torsión, borde irregular, pelillos y extremos afinados. Aquí se consigue con otra técnica: una tira de hilo calculada fibra a fibra (normales, oclusión y transparencia) e iluminada en WebGL. |
| Jackie Zhang | Los papeles tienen un borde roto con el alma blanca del papel a la vista. Las piezas se levantan al cogerlas. |

## Tres direcciones para la interfaz

**A. El orillo.** Las telas de verdad llevan en el borde una franja con el nombre, el año y los puntos de color con los que se estamparon. Esa franja es la interfaz: abajo en el móvil, a la izquierda en el escritorio. Los puntos de color son los hilos del tablero y cada palabra impresa es un control. No flota nada sobre la tela.

**B. El costurero.** Un cajón que se abre desde abajo con compartimentos: madejas, motivos, materiales. Muy táctil, pero tapa la tela y obliga a abrirlo para todo.

**C. El marco.** La tela dentro de un paspartú y los controles en el cartón, como un pie de obra. Fiel a la referencia, pero roba mucha pantalla en un móvil y convierte el tablero en un cuadro terminado, cuando es algo a medio hacer.

**Elegida: A.** En la referencia todo lo que no es hilo se calla y se queda en el borde. El orillo hace lo mismo y solo tiene sentido en una tela: en otra app, una franja de tejido con puntos de estampación no significaría nada. El marco de madera queda para la exportación, que es cuando el tablero sí es un cuadro.

## Luz

Una sola: arriba a la izquierda. Vale para hilo, papel, tela y mercería.

## Escala

La unidad es la celda de la tela (distancia entre dos agujeros). Una foto normal mide entre 40 y 60 celdas de ancho. Las puntadas nunca cambian de tamaño ni giran: si la foto crece, caben más.
