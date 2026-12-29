# Decisiones

- **Letras:** el encargo pedía no bordar texto por defecto. Después se pidió caligrafía como la de la referencia, así que las letras son una de las propuestas, con una frase corta que se puede cambiar. El nombre de la cosa nunca se borda solo.
- **Manda el punto de cruz:** los símbolos de línea se probaron a punto atrás y se descartó. Todo motivo, letra y símbolo va en cruces; las hebras largas y los rellenos salen solo en alguna propuesta suelta.
- **Foto convertida en dibujo de puntos:** probada y descartada. Salía confusa y se notaban los cuadrados.
- **Bloque con color de la foto:** sobre una foto en blanco y negro se cose con los colores originales, reducidos a unos 14 hilos.
- **El tablero se piensa entero:** no toda foto lleva bordado. Más o menos cuatro de cada diez van solo sujetas (cruces en las esquinas, alfiler, cinta). Por cada cinco cosas hay una pieza grande, palabra o símbolo, que cruza dos o más fotos. Se guarda aparte (`bordados`) porque no es de ninguna.
- **Ningún bordado pisa otro:** `src/colocar.ts` mira casilla a casilla hilo, agujas, etiquetas y notas antes de dejar nada. Si una foto no cabe, se aparta. Al soltar algo con el dedo se queda en el hueco libre más cercano.
- **Estado sin bordado propio:** en una foto sin bordado lo cuentan las esquinas: dos cruces y un cabo suelto si la quieres, cuatro si está comprada. Las piezas grandes se terminan cuando has comprado todo lo que unen.
- **«Lo quiero» va cosido casi al 90 %**, no por la mitad: con menos, el dibujo no se reconocía.
- **Si mueves una foto que estaba bajo una pieza grande** y ya no une dos cosas, esa pieza se descose y se cose otra donde tenga sentido. Las que pones tú no se quitan solas.
- **Una idea sin foto** es una ficha pequeña de papel con el nombre escrito. No está bordado: es tinta.
- **Blanco sobre blanco:** a las fotos casi blancas se les fuerza el contraste.
- **Recorte:** primero se prueba a vaciar el fondo liso, sin descargar nada. Si no lo es, se usa U²-Netp (unos 20 MB la primera vez). Se descartó @imgly por su licencia AGPL.
- **IA:** `@cf/mistralai/mistral-small-3.1-24b-instruct`, dentro del cupo gratuito de Workers AI. Probada con tres fotos reales y una captura con una instrucción trampa, que ignoró.
- **Dos ediciones a la vez:** se combinan campo a campo. Si chocan en el mismo campo, gana la última y la otra queda en la ficha para elegir. Mover algo en dos sitios no cuenta como choque. Se guardan las dos versiones más recientes: si tres sitios sin conexión cambian el mismo campo, la más antigua se pierde.
- **Fotos en el dispositivo:** se guardan como bytes y no como Blob, porque Safari los rechaza en modo privado.
