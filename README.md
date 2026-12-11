# ⚡ CHISPA — Juegos en Grupo (PWA)

**CHISPA** es una aplicación web progresiva (PWA) pensada para jugar en grupo entre amigos desde **iPhone** y **Android**, gratis y sin pasar por App Store ni Play Store.

Incluye 4 experiencias sincronizadas por internet en tiempo real con estética *Private Lounge*:
- 🃏 **Cartas de Noche**: retos, verdades, prendas y desafíos relámpago personalizados con los nombres de la sala, racha y puntos.
- 🍾 **La Botella**: ruleta con botella de cristal tallado sincronizada en tiempo real entre todos los dispositivos (Verdad, Reto o Prenda).
- 🕵️ **El Impostor**: palabras secretas, pistas sutiles opcionales, temporizador de debate, primer turno automático y votación secreta.
- 🎭 **¿Quién lo dijo?**: confesiones anónimas con niveles o pregunta personalizada, votación y bono *Maestro del engaño*.

---

## 🔐 Clave de acceso privada

Al abrir la app por primera vez, se pide la clave privada:

- **Clave de acceso:** `030804`

Una vez ingresada la clave `030804`, el jugador puede elegir entre instalar CHISPA como app/acceso directo en su teléfono o entrar a jugar directamente desde el navegador.

---

## 🚀 Cómo desplegar gratis en Vercel (desde GitHub)

Repositorio oficial: `https://github.com/innovamobili1z-cloud/chispa.git`

### 1. Sube el código a GitHub
Si todavía no subiste la rama `main`, ejecuta en la carpeta del proyecto:

```bash
git push -u origin main
```

### 2. Importa el proyecto en Vercel
1. Entra a [vercel.com](https://vercel.com) e inicia sesión con tu cuenta de GitHub.
2. Haz clic en **Add New → Project** y selecciona el repositorio **`innovamobili1z-cloud/chispa`**.
3. Vercel detectará automáticamente **Vite** (`npm run build` → `dist/`) gracias a `vercel.json`. Haz clic en **Deploy**.

### 3. Conecta Upstash Redis gratis en 3 pasos (para multijugador por internet)
Para que las salas se sincronicen entre amigos que están en diferentes redes (4G, 5G o distintos Wi-Fi) sin perder partidas entre funciones serverless:

1. En tu proyecto dentro de **Vercel Dashboard**, ve a la pestaña **Storage** → **Create Database** → elige **Upstash Redis** (plan **Free**) y conéctala al proyecto (**Connect**).
2. Vercel añadirá automáticamente las variables `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` (o `KV_REST_API_URL` / `KV_REST_API_TOKEN`).
3. Ve a **Deployments** y haz clic en **Redeploy** en el último despliegue para activar las variables.

> **Nota:** En desarrollo local (`npm run dev` o `npm run preview`), si no hay variables de Redis configuradas, CHISPA usa almacenamiento en memoria local automáticamente.

---

## 🔄 Cómo subir actualizaciones en el futuro

Cada vez que hagas cambios en el proyecto:

```bash
git add .
git commit -m "Mejora en CHISPA"
git push -u origin main
```

Vercel volverá a compilar y publicar tu app automáticamente en segundos.

---

## 📱 Cómo juegan tus amigos en iPhone y Android (sin estar en el mismo Wi-Fi)

1. Abre el enlace de Vercel (por ejemplo `https://chispa.vercel.app`) y comparte la URL o el código de sala por **WhatsApp**.
2. Cada amigo entra desde su propio celular (con datos móviles 4G/5G o cualquier Wi-Fi), ingresa la clave **`030804`** y elige:
   - **Android (Chrome / Edge):** tocar el botón **"Instalar App / Acceso directo en Android"** (o menú `⋮` → *"Instalar aplicación"* / *"Añadir a pantalla de inicio"*).
   - **iPhone (Safari):** tocar **Compartir** (cuadro con flecha `↑`) → **"Añadir a pantalla de inicio"**.
   - **Directo en la web:** tocar **"Jugar ahora en la web →"** para entrar al instante sin instalar nada.
3. El anfitrión crea una sala y comparte el enlace `?room=XXXX` o el código de 4 letras. ¡Listo para jugar desde cualquier lugar!

---

## 🛠️ Desarrollo local

```bash
npm install
npm run dev
```

Para probar el bundle de producción con las rutas `/api/health` y `/api/room` activas localmente:

```bash
npm run build
npm run preview
```
