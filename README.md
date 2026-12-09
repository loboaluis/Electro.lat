# Electrotech · Portal de servicio

Portal web responsive para reparaciones. Sin configurar Supabase, abre una vista de demostración de administrador que guarda datos en `localStorage`; con Supabase configurado, activa login, registro de clientes y persistencia de perfiles/solicitudes.

## Iniciar en desarrollo

```bash
npm install
npm run dev
```

Vite muestra la dirección local en la consola. Para generar una compilación de producción usa `npm run build`.

## Incluye

- Resumen del negocio, servicios, cotizaciones y finanzas.
- Alta de solicitudes y cotizaciones, actualización de estado y desglose de mano de obra/materiales.
- Notificaciones dentro del portal, búsqueda, filtros e historial.
- Recibo imprimible/guardable como PDF desde el navegador.
- Ajustes del nombre y color de marca reflejados en la interfaz.
- Diseño adaptable con estilos de vidrio esmerilado.
- Chat de cliente y bandeja del administrador con notificación por mensaje.
- Bot de reglas por palabras clave con variables `{cliente}`, `{servicio}`, `{id}` y `{estado}`.
- Proxy opcional de servidor para Gemini; la clave permanece en el servidor.

## Chat y respuestas automáticas

El botón flotante de chat abre la vista de cliente de demostración. En **Chats** puedes consultar el hilo y responder; cada mensaje del cliente genera una notificación en el portal. En **Configuración → Asistente de respuestas automáticas** puedes encender/apagar el bot, editar bienvenida y mensaje alternativo, agregar condiciones por palabras separadas con comas, y personalizar respuestas con las variables disponibles.

Para habilitar Gemini en desarrollo, copia `.env.example` como `.env.local`, agrega tu clave de Google AI Studio en `GEMINI_API_KEY` y reinicia `npm run dev`. Selecciona **IA de Gemini + reglas** en Configuración. El endpoint de Vite envía la solicitud desde el servidor usando el encabezado `x-goog-api-key`, conforme a [la referencia oficial de Gemini](https://ai.google.dev/api/generate-content); la clave no llega al navegador. Gemini recibe el mensaje y el nombre/servicio asociado para redactar respuestas. Si no está configurado o falla, se usan las reglas y el mensaje alternativo. Para producción, aloja este endpoint en el backend del sitio y configura la clave como secreto del servidor.

## Instalar como aplicación (PWA)

La app incluye manifiesto, iconos adaptables y caché del shell para abrirla como aplicación instalada. En Android/Chrome o escritorio, abre el sitio HTTPS y usa **Instalar aplicación** o **Añadir a pantalla de inicio**. En iPhone/iPad, abre el sitio en Safari, toca **Compartir → Añadir a pantalla de inicio**. La PWA necesita HTTPS (Cloudflare lo proporciona para el dominio publicado); el service worker se registra en producción y no en `npm run dev`. La caché guarda solo los archivos de interfaz; los datos privados y las llamadas a Supabase/Gemini no se almacenan para uso sin conexión.

## Activar Supabase (cuentas y solicitudes)

1. Copia `.env.example` a `.env.local` en la raíz y completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con los datos de tu proyecto. Reinicia `npm run dev` después de guardar.
2. En Supabase abre **SQL Editor**, crea una consulta y ejecuta `supabase/schema.sql`. Esto crea perfiles, solicitudes y políticas de acceso RLS.
3. En **Authentication → URL Configuration**, añade `http://localhost:5173/**`, `http://127.0.0.1:5173/**` y `https://electrotech.lat/**` a Redirect URLs. La app devuelve el correo de confirmación al mismo origen desde el que se registró.
4. Regístrate en la app. Las nuevas cuentas son clientes y eligen COP, EUR o USD. Si Supabase requiere confirmación por correo, confírmala antes de iniciar sesión.
5. Para promover tu cuenta a administradora, reemplaza el correo en `supabase/promote-first-admin.sql` y ejecuta esa consulta desde SQL Editor. Cierra sesión y vuelve a entrar.

Si ya habías ejecutado la versión anterior del esquema, no la vuelvas a correr: ejecuta `supabase/update-registration-fields.sql` para añadir nombre de empresa, teléfono, dirección, correo y contacto de cotización a las tablas existentes. Después, vuelve a iniciar sesión. Las cotizaciones con correo muestran **Preparar correo**, que abre el programa de correo del administrador; el envío automático desde el servidor necesitará SMTP/proveedor de correo.

En el navegador se usa solo la clave **publishable** (también se acepta la clave pública heredada `anon`). Nunca pongas una clave `secret` o `service_role` en una variable `VITE_` ni en código de navegador. Las políticas RLS restringen las solicitudes de clientes a su propia cuenta. Al conectar Supabase, el alta de solicitudes, la lista de servicios y los cambios de estado básicos se guardan en la base; el resto de ajustes, chats, fotos y sincronización en tiempo real se integrará en etapas posteriores. Sin credenciales, la app conserva la vista demo local.

## Siguiente etapa

Los recibos son comprobantes de servicio, no comprobantes tributarios. Para producción todavía hay que configurar el dominio/redirects de Auth, almacenamiento privado de fotografías, sincronización de chat y notificaciones en tiempo real, copias de seguridad y el despliegue detrás de Cloudflare Tunnel.
