# SPH MES: cómo subirlo al servidor

Guía para publicar el MES (`sph-mes`) en el servidor. Es una web estática (React + Vite):
se compila una vez y el resultado (carpeta `dist/`) lo sirve Nginx. No tiene backend propio:
usa la **misma API PHP y el mismo broker MQTT que SPH Monitoreo**, que ya están andando.

```
Navegador ──HTTPS──► Proxy (Traefik) ──► Nginx (contenedor "mes")
                                          ├── /            → archivos de dist/
                                          ├── /api/...     → API PHP (saphirus-api)
                                          └── /mqtt        → broker MQTT por WebSocket (saphirus-mosquitto:9001)
```

---

## 1. Qué hace falta

- Acceso al repositorio: `https://github.com/ColoPoliti/sph-mes` (rama que indique Mariano).
- En el servidor, una de estas tres opciones:
  - **A.** Docker, igual que el monitor (recomendada).
  - **B.** Nginx o Apache, compilando en el servidor (requiere Node 22).
  - **C.** Nginx o Apache, recibiendo la carpeta `dist/` ya compilada (no requiere Node).
- Datos que pasa Mariano (**no están en git**):
  - Contraseña del usuario MQTT de **solo lectura** (`web_lectura`).
  - Dominio o subdominio donde va a quedar el MES (ej.: `mes.saphirus.com.ar`).

---

## 2. Configuración: `config.env` (igual que el monitor)

La configuración **no se graba al compilar**: va en el archivo **`config.env`**, que queda en la raíz
del sitio, junto a `index.html` (en el repo está en `public/config.env` y el build lo copia a `dist/`).
Se edita **en el servidor** con cualquier editor y se aplica al recargar la página (F5): no hace falta
volver a compilar.

```env
MQTT_URL=/mqtt
MQTT_USER=web_lectura
MQTT_PASS=<la pasa Mariano>   # OBLIGATORIA: sin esto el monitoreo no conecta
BROKER_ETIQUETA=
API_BASE=/api
```

- `MQTT_URL=/mqtt` usa el proxy del mismo sitio y sirve igual por HTTP y por HTTPS (elige ws/wss solo).
  También acepta una URL completa (`ws://10.200.1.243:9001`).
- La contraseña **no se sube a git**: en el repo `MQTT_PASS` está vacía y se completa en el servidor.
- Este archivo lo descarga el navegador de cada usuario: por eso el usuario MQTT es de **solo lectura**
  y **no** se ponen usuarios ni claves de la base.
- El `.env.example` / `.env.local` del repo son **solo para desarrollo**: en el servidor no se usan.

---

## 3. Opción A (recomendada): Docker, igual que el monitor

Estos archivos **ya están en la raíz del repositorio** (`Dockerfile`, `nginx.conf` y `.dockerignore`);
se copian acá como referencia.

### `Dockerfile`

```dockerfile
# SPH MES: compila la app y la sirve con Nginx.

# --- Etapa 1: compilación ---
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# --- Etapa 2: servidor web ---
FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
```

> La configuración (`config.env`) no se mete en la imagen a mano: se monta desde el servidor
> al levantar el contenedor (ver "Compilar y levantar"), así se edita sin reconstruir.

### `nginx.conf`

```nginx
# Nginx del contenedor "mes". El HTTPS lo resuelve el proxy de adelante (Traefik).

map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

server {
    listen 80;
    server_name _;

    root /usr/share/nginx/html;
    index index.html;

    # DNS interno de Docker: Nginx arranca aunque la API o el broker estén caídos
    resolver 127.0.0.11 valid=10s ipv6=off;

    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml;

    # API PHP: /api/lotes.php -> http://saphirus-api/lotes.php
    location /api/ {
        set $api_host saphirus-api;
        rewrite ^/api/(.*)$ /$1 break;
        proxy_pass http://$api_host:80;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # Broker MQTT por WebSocket: /mqtt -> ws://saphirus-mosquitto:9001
    location = /mqtt {
        set $mqtt_host saphirus-mosquitto;
        proxy_pass http://$mqtt_host:9001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_read_timeout 1h;
        proxy_send_timeout 1h;
    }

    # Archivos con hash en el nombre: caché larga
    location /assets/ {
        try_files $uri =404;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # Service worker de la web app (PWA) y su manifest: siempre se piden al servidor,
    # así el navegador detecta enseguida cuando se sube una versión nueva
    location = /sw.js {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
    }
    location = /manifest.webmanifest {
        default_type application/manifest+json;
        add_header Cache-Control "no-cache";
    }

    # La configuración (config.env) se edita en el servidor: nunca en caché
    location = /config.env {
        add_header Cache-Control "no-store";
    }

    # Rutas de la app (/calidad/pendientes, /elaboracion/lotes/13...): devolver index.html
    location / {
        add_header Cache-Control "no-cache";
        try_files $uri $uri/ /index.html;
    }
}
```

Los nombres `saphirus-api` y `saphirus-mosquitto` son los contenedores que ya usa el monitor.
El contenedor del MES tiene que estar **en la misma red de Docker** que ellos.

### Compilar y levantar

```bash
git clone https://github.com/ColoPoliti/sph-mes.git
cd sph-mes

# config.env del servidor: fuera del repo, para que un git pull no lo pise
mkdir -p /opt/sph-mes
cp public/config.env /opt/sph-mes/config.env
nano /opt/sph-mes/config.env            # completar MQTT_PASS (punto 2)

docker build -t sph-mes .
docker run -d --name mes --restart unless-stopped --network <red-del-monitor> \
  -v /opt/sph-mes/config.env:/usr/share/nginx/html/config.env:ro \
  sph-mes
```

Después, en Traefik, publicar el contenedor `mes` (puerto 80) en el dominio elegido, con el mismo
esquema de etiquetas/certificado que tiene el contenedor del monitor.

Para cambiar la configuración: editar `/opt/sph-mes/config.env` y recargar la página (F5).
No hace falta reconstruir ni reiniciar el contenedor.

### Actualizar a una versión nueva

```bash
cd sph-mes
git pull
docker build -t sph-mes .
docker rm -f mes
docker run -d --name mes --restart unless-stopped --network <red-del-monitor> \
  -v /opt/sph-mes/config.env:/usr/share/nginx/html/config.env:ro \
  sph-mes
```

---

## 4. Opción B: sin Docker (Nginx o Apache ya instalados)

```bash
git clone https://github.com/ColoPoliti/sph-mes.git
cd sph-mes
npm ci
npm run build
```

Copiar el **contenido** de `dist/` a la carpeta del sitio y completar `MQTT_PASS` en el
`config.env` que quedó ahí (punto 2). Ojo: al subir una versión nueva, no pisar ese `config.env`
(o volver a completarlo).

Configurar el servidor web con lo mismo que el `nginx.conf` de arriba, cambiando los destinos por
las direcciones reales:

- `/api/` → `http://10.200.1.243:8080/` (la API no manda CORS: tiene que ir por proxy).
- `/mqtt` → `http://10.200.1.243:9001` con Upgrade de WebSocket (la app se conecta siempre a `/mqtt`;
  si no se puede armar este proxy, poner en `config.env` la URL directa: `MQTT_URL=ws://10.200.1.243:9001`,
  que solo funciona si el sitio va por HTTP).
- Todo lo demás → `index.html` (si no, al recargar `/calidad/pendientes` da 404).

En Apache: `mod_rewrite`, `mod_proxy`, `mod_proxy_http` y `mod_proxy_wstunnel`, con un
`FallbackResource /index.html`.

---

## 4 bis. Opción C: recibir la carpeta `dist/` ya compilada (sin compilar en el servidor)

Si Mariano compila en su PC y pasa la carpeta (por ejemplo, en un `.zip`), en el servidor **no hace
falta Node ni git**: solo el servidor web configurado como en la opción B.

**Del lado de quien compila** (en la carpeta del proyecto):

```bash
npm ci          # solo la primera vez o si cambiaron las dependencias
npm run build   # genera (o reemplaza) la carpeta dist/
```

Hay que volver a compilar **cada vez que cambia el código**; cambiar la configuración no
(eso va en `config.env`). Se pasa la carpeta `dist/` completa.

**Del lado del servidor**:

1. Copiar el **contenido** de `dist/` (no la carpeta en sí) a la raíz del sitio. Tiene que quedar:
   ```
   <raíz del sitio>/
   ├── index.html
   ├── config.env
   ├── assets/        (JS y CSS)
   ├── sw.js, workbox-*.js, manifest.webmanifest   (web app)
   ├── favicon.svg, icons.svg, logosaphirus.png, pwa-*.png, apple-touch-icon.png
   ```
2. **Primera vez**: completar `MQTT_PASS` en el `config.env` de la raíz del sitio.
3. **Actualizaciones**: antes de copiar la versión nueva, guardar el `config.env` del servidor y
   volver a ponerlo después (el de `dist/` viene con la contraseña vacía). Se puede borrar la carpeta
   `assets/` vieja: los archivos nuevos tienen otro nombre.
4. Recargar el navegador (F5) y seguir el checklist (punto 6).

Si se usa Docker, esta opción no aplica: la imagen compila sola desde el código (opción A).

---

## 5. Cambios que necesita la API PHP

El MES usa los mismos endpoints que el monitor (`login.php`, `sesion.php`, `logout.php`,
`lotes.php`, `calidad.php`, `usuarios.php`, `api.php`). Para que todo funcione igual hace falta:

1. **`usuarios.php`**: aceptar, además de `superadmin`, `admin` y `usuario`, los roles del MES:
   `produccion`, `elaborador`, `linea`, `auditoria`, `calidad` y `compras`
   (al crear un usuario y al cambiarle el rol). Si no, devuelve "Rol inválido".
2. **`calidad.php`**: permitir aprobar/rechazar también a `superadmin` y a `calidad`
   (hoy solo `admin`). Si no, esos perfiles reciben 403 al aprobar un lote.
3. Tener al menos un usuario **`superadmin`** activo en la tabla `usuarios`
   (es el único que ve Administración → Usuarios).

---

## 6. Checklist para probar

1. Abrir el sitio **sin iniciar sesión**: carga el inicio y se puede entrar a todos los módulos
   a mirar, pero los botones de acción (aprobar, priorizar, registrar...) están deshabilitados u ocultos.
2. **Monitoreo**: las salas aparecen "en línea" y se mueve el peso → MQTT OK.
   Si quedan todas sin conexión: revisar `MQTT_URL` y `MQTT_PASS` en `config.env` y el proxy `/mqtt`.
3. **Iniciar sesión** con un usuario real → login OK (si da error de red, revisar el proxy `/api`).
4. **Elaboración → Historial**: aparecen los lotes reales → `lotes.php` OK.
5. **Calidad → Lotes a liberar**: aprobar uno y quitar la aprobación → `calidad.php` OK.
6. **Administración → Usuarios** (con un superadmin): crear un usuario de prueba, cambiarle el rol,
   darlo de baja y reactivarlo → `usuarios.php` OK.
7. Recargar el navegador (F5) estando en `/calidad/pendientes`: tiene que seguir en esa pantalla
   (si da 404, falta el fallback a `index.html`).
8. **Exportar** en cualquier tabla: baja un `.xlsx` que abre en Excel.
9. **Web app**: en Chrome/Edge (o en el celular) aparece el botón "Instalar app" en la barra de arriba.
   Requiere **HTTPS** (o `localhost`): por HTTP plano el navegador no deja instalarla.
   Al subir una versión nueva, a quien tenga la app abierta le sale el aviso "Hay una versión nueva"
   con el botón "Actualizar" (si no sale, revisar que `/sw.js` no quede en caché: ver `nginx.conf`).

Para ver la app sin depender de la API ni del broker (por ejemplo, para descartar un problema del
servidor): abrir el sitio con `/?demo` (se entra con usuario = contraseña = perfil, ej. `admin`/`admin`).

---

## 7. Problemas comunes

| Síntoma | Causa probable |
| --- | --- |
| Pantalla en blanco | Se subió la carpeta `dist` en vez de su contenido, o falta el fallback a `index.html` |
| 404 al recargar una página interna | Falta `try_files ... /index.html` (o `FallbackResource` en Apache) |
| "No se pudo consultar" en todas las tablas | El proxy `/api` no llega a la API PHP |
| Login no queda guardado | La cookie `SPHSESION` no vuelve: la API tiene que ir por el **mismo dominio** (`/api`), no por otra URL |
| Monitoreo sin datos y el resto anda | MQTT: falta `MQTT_PASS` en `config.env`, falta el proxy `/mqtt`, o se puso una URL `ws://` directa en un sitio HTTPS |
| Subí una versión nueva y el monitoreo dejó de andar | Se pisó el `config.env` del servidor con el de `dist/` (contraseña vacía): volver a completarlo |
| Cambié `config.env` y no se nota | Recargar con F5; revisar que se editó el archivo del servidor (en Docker, el montado con `-v`) |
| Abro `/config.env` en el navegador y veo la página del MES | El archivo no está en la raíz del sitio: la app usa los valores de fábrica (sin contraseña MQTT) |
