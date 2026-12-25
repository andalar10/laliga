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
c sw.js 'caches.match' 'App abierta sin conexión'
c vercel.json 'Content-Security-Policy' 'CSP'
[ "$fallos" -eq 0 ] && echo 'Todo en su sitio' || { echo "$fallos comprobaciones fallidas"; exit 1; }
