#!/usr/bin/env bash
# Comprueba que las piezas clave siguen existiendo. Ejecutar antes de cada entrega.
set -u
cd "$(dirname "$0")/.."
fallos=0
c() { if grep -qE -- "$2" "$1" 2>/dev/null; then echo "  ✓ $3"; else echo "  ✗ FALTA: $3 ($1)"; fallos=$((fallos+1)); fi; }
c js/api.js "provider: 'google'" 'Entrar con Google'
c js/liga.js 'export const CALENDARIO' 'Calendario impreso'
for f in jornadas clasificacion palmares jornadaActual barajar; do c js/liga.js "function $f" "Regla $f"; done
for f in pantallaAcceso inicio pedirCodigo formulario verJornada marcador celebrar verTabla opciones confirmarFin sincronizar; do c js/app.js "function $f" "Pantalla o pieza $f"; done
c js/app.js 'Borrar resultado' 'Borrar un resultado'
c js/app.js 'Otra liga con los mismos' 'Repetir liga'
c js/app.js 'dos turnos extra de fichajes' 'Aviso de fichajes'
c js/pendientes.js 'localStorage.setItem' 'Resultados sin conexión'
c db/001_partidos.sql 'enable row level security' 'Permisos por persona'
c js/instalar.js 'beforeinstallprompt' 'Instalar la app'
c js/app.js 'botonInstalar\(\)' 'Botón de instalar en pantalla'
c manifest.webmanifest 'maskable-512' 'Icono adaptado a Android'
c js/liga.js 'export const orden' 'Vuelta girada sin cruzar resultados'
c js/api.js "!== 'sin_funcion'" 'Guardar sin db/002'
c js/copia.js 'function leerCopia' 'Ligas sin conexión'
c js/app.js 'function preguntarChoque' 'Choque de resultados'
c js/app.js 'function verPersonas' 'Personas y código'
c js/app.js 'function invitar' 'Preguntar antes de unirse'
c js/app.js "addEventListener\('popstate'" 'Botón Atrás'
c js/app.js "'Deshacer'" 'Deshacer al borrar'
c js/app.js 'function pintarEstado' 'Aviso de liga desfasada'
c js/ui.js 'dialog\[open\]' 'Avisos encima de las ventanas'
c js/pendientes.js 'otraVez' 'Envío al volver la red'
c js/flechas.js 'ArrowRight' 'Flechas y mando'
c db/002_control_y_conflictos.sql 'function public.pl_anotar' 'Resultados sin pisar'
c db/003_endurecer_acceso.sql '"method":"oauth"' 'Solo sesiones abiertas con Google'
c db/003_endurecer_acceso.sql 'pl_ligas_nombre_largo' 'Largo máximo de los nombres'
for f in js/*.js css/estilos.css; do c sw.js "/$f" "Sin conexión: $f"; done
c sw.js 'caches.match' 'App abierta sin conexión'
c vercel.json 'Content-Security-Policy' 'CSP'
[ "$fallos" -eq 0 ] && echo 'Todo en su sitio' || { echo "$fallos comprobaciones fallidas"; exit 1; }
