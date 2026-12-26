# Historial de funciones

## 1.4 (26-12-2026)
- Ya funciona «Personas y código»: quien crea la liga ve quién ha entrado, puede quitar a alguien y cambiar el código. Estaba en la app desde la 1.1, pero faltaba aplicarlo en la base de datos.
- Dos personas ya no pueden pisarse un resultado aunque lo guarden en el mismo instante.
- Solo valen las sesiones abiertas con Google.
- Los nombres tienen un largo máximo real: 40 caracteres la liga y 20 cada equipo, espacios incluidos.
- El máximo de 20 personas por liga se cumple aunque entren varias a la vez. El de 30 ligas por cuenta ya se aplica.

## 1.3 (26-12-2026)
- El botón Atrás vuelve a «Mis ligas» en vez de salir de la app, y al recargar se sigue en la misma liga.
- Al borrar un resultado aparece «Deshacer» durante unos segundos. El botón de borrar está separado de «Guardar» y en rojo.
- Los avisos se ven también con una ventana abierta.
- La liga avisa si no hay conexión y pueden faltar resultados de otras personas.
- Las jornadas completas llevan una marca, y los botones de la cabecera se distinguen del fondo.
- Los nombres largos ya no se parten en móvil ni tableta. La clasificación tiene más aire y en el móvil empieza más arriba.
- Con el móvil apaisado caben todos los partidos de la jornada. En la tele, letra y borde de foco más grandes, y el foco no se pierde.
- Si la conexión vuelve mientras se intentaba enviar un resultado, se envía al momento.

## 1.2 (25-12-2026)
- Segunda vuelta girada: quien jugó en casa en la ida juega fuera en la vuelta. La hoja impresa repetía algunos partidos. Lo ya apuntado sigue siendo de los mismos equipos.
- Los resultados se guardan en el servidor y se ven en otros dispositivos aunque la base de datos no tenga aún el cambio de la 1.1. La 1.1 los dejaba solo en el móvil.

## 1.1 (25-12-2026)
- Botón «Instalar app» en el acceso y en «Mis ligas», con instrucciones si el navegador no la instala solo.
- Icono propio elegido por Andrés, adaptado a Android, iPhone y ordenador.
- Sin conexión también se abren las ligas ya vistas, aunque la sesión haya caducado, y se sigue apuntando.
- Si dos personas apuntan distinto el mismo partido, la app lo enseña y pregunta en vez de pisar el resultado.
- Quien crea la liga ve quién ha entrado, puede quitar a alguien y cambiar el código.
- Los enlaces de invitación preguntan antes de unirte. Máximo de 30 ligas creadas por cuenta.
- El marcador cabe entero con el móvil apaisado; dos columnas en tableta; letra grande y manejo con flechas en la tele.
- Goles a favor visibles en el móvil. «Mis ligas» enseña quién juega y no repite nombres.
- Los botones dicen qué están haciendo y los errores desaparecen al corregirlos.

## 1.0 (25-12-2026)
- Entrar con Google.
- Crear ligas de 4 o 6 equipos con nombre, color de ficha y sorteo del orden.
- Calendario de ida y vuelta igual que la hoja impresa del juego.
- Apuntar, corregir y borrar resultados con botones grandes de sumar y quitar gol.
- Clasificación automática, campeón de invierno, campeón y subcampeón.
- Aviso de los dos turnos extra de fichajes al completar una jornada.
- Compartir una liga con enlace o código: varios móviles apuntan y ven lo mismo.
- Sin conexión, los resultados se guardan en el dispositivo y se envían después.
- Historial de ligas y repetir liga con los mismos equipos.
- Se puede instalar en la pantalla de inicio.

La lista de comprobaciones contra regresiones está en `scripts/comprobar-regresiones.sh`.
