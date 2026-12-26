# Revisiones

## Seguridad: 26-12-2026 (versión 1.4)
Decidido por Andrés: puede entrar cualquier cuenta de Google y ve solo sus ligas, y quien se une con el código puede apuntar resultados.

- Corregido: no se podía expulsar ni cambiar el código (002 sin aplicar), largo de nombres esquivable con espacios, sesiones que no eran de Google y tope de personas con entradas a la vez.
- Revisado sin hallazgos: secretos en el código y su historial, XSS, CSP y cabeceras, supabase-js 2.121.0 (idéntica a la oficial) y aislamiento entre cuentas.
- Riesgo aceptado: cualquiera con el código puede cambiar o borrar resultados, y no queda registro de quién lo hizo. Remedio: quitar a esa persona, que también cambia el código.

## Diseño: 26-12-2026 (versión 1.3)
Decidido por Andrés: mantener el aire de hoja impresa, partidos y clasificación en la misma página, un solo tema, móvil para apuntar y tele para mirar, y borrar con «Deshacer».

- Corregido: botón Atrás, avisos tapados, borrado sin vuelta atrás, contraste de cabecera y jornadas, nombres partidos, tabla apretada, móvil apaisado, foco en la tele y aviso de liga desfasada.
- Probado con navegador y datos simulados. Falta probarlo en una tele y un iPhone reales.
