# Registro de continuación

## Objetivo del proyecto

Crear en etapas un portal para Electrotech en `electrotech.lat`: el administrador gestiona solicitudes de reparación; los clientes tendrán cuentas, podrán enviar solicitudes con tipo, urgencia, fotos y comentarios, aprobar cotizaciones, consultar estado en tiempo real y descargar recibos. La web debe adaptarse a móviles, tablets y PC, y ser instalable en iOS/Android. El administrador necesita marca configurable, notificaciones, balances e historial.

## Estado al 7 de diciembre de 2026

- El repositorio estaba vacío salvo por Git.
- Primera interfaz implementada en `src/main.js` y `src/style.css`, con páginas Inicio, Servicios, Cotizaciones, Finanzas y Configuración.
- Se pueden agregar solicitudes/cotizaciones, actualizar estados y precios por servicio, filtrar y buscar, ver notificaciones, personalizar marca/color y abrir recibos imprimibles para guardar como PDF.
- Datos de muestra y cambios persisten en `localStorage` del navegador actual. No hay cuentas reales, API, base de datos central ni sincronización. Fotografías muestran una nota de que se habilitarán con almacenamiento del servidor.
- `README.md` contiene instrucciones de desarrollo y compilación.
- Verificación realizada: `npm install` y `npm run build` completados correctamente.
- Ajuste posterior: tablas de solicitudes en pantallas estrechas pasan a tarjetas de dos columnas (una columna en móvil pequeño) con los datos principales a la vista.
- Añadidos dos controles flotantes: modo oscuro y tamaño de interfaz (pequeño, normal y grande), con preferencia guardada en `localStorage`.
- Se quitó el nombre de administrador ficticio; la interfaz ahora usa “Administrador” / “Administrador principal” hasta que se configure la cuenta real.
- Verificación posterior: compilación `npm run build` correcta; revisión visual de lista de servicios, modo oscuro y control de tamaño en el navegador.
- Monedas EUR, COP y USD añadidas como preferencia del negocio y selector para la moneda del perfil cliente al crear una solicitud/cotización. La moneda se guarda en cada servicio y se conserva en cotizaciones, importes de detalle e impresos. Los balances agregan únicamente la moneda principal, sin conversión automática.
- Añadida carga local de un logo (PNG/JPG/WebP/SVG, hasta 1 MB) con vista previa y uso en el recibo.
- Las notificaciones abren la solicitud asociada. Si la solicitud está pendiente, el administrador puede aceptarla o rechazarla desde el detalle.
- El control de texto ahora escala tamaños tipográficos sin hacer zoom de las ventanas ni tarjetas.
- Ajuste adicional de accesibilidad: escala tipográfica inicial aumentada a 1.15 y control ampliado a cuatro niveles (normal, grande, muy grande y pequeño). Se migran las preferencias antiguas de tamaño para evitar quedar en la opción diminuta anterior; la escala modifica fuentes y conserva las dimensiones de los paneles.
- Nuevo ajuste: tamaño base elevado a 1.25 y niveles de letra 1.25×, 1.4×, 1.6× y 0.95×. Las preferencias de versiones anteriores se migran una sola vez; la versión del ajuste se guarda para mantener también el nivel pequeño al recargar.
- Reforzado el tema oscuro para mejorar contraste de texto, campos, tablas, tarjetas, etiquetas de estado, notificaciones y filtros.
- Verificación: `npm run build` finaliza correctamente.
- Añadidos halos de luz azul, lavanda y menta en el fondo con desplazamiento lento, superficies de vidrio con blur y saturación, reflejos y sombra interior, entrada elástica de tarjetas y micro rebotes al pulsar/hover. La animación respeta `prefers-reduced-motion`.
- Añadidos chats cliente/administrador, notificación dentro del portal por mensaje, y reglas de respuesta automática con bienvenida, fallback, condiciones por palabras y variables.
- Añadido proxy opcional para Gemini en Vite dev/preview; el secreto se lee de `.env` del servidor, y `.env.example` documenta configuración. Se requiere completar esa clave localmente para activar las respuestas de Gemini. La conversación demo vive en `localStorage`, no sincroniza entre dispositivos hasta tener backend/DB.
- Los datos de demo se guardan en localStorage; el alta real de cuentas cliente y la sincronización entre dispositivos aún dependen de la siguiente etapa de backend.

## Próxima etapa sugerida

1. Acordar el backend apropiado para un solo negocio con clientes externos: servidor web en el equipo/VPS con base de datos central (SQLite para piloto en un solo servidor, PostgreSQL para operación más robusta), no una base SQLite aislada en el dispositivo del cliente.
2. Implementar API, autenticación/roles de administrador y cliente, y migrar persistencia desde `localStorage`.
3. Implementar carga y resguardo de fotografías, área privada de cliente, progreso/notificaciones y recibos PDF con plantilla de servicio.
4. Añadir manifiesto/service worker PWA y revisar publicación detrás de Cloudflare Tunnel con dominio y HTTPS.

## Riesgos pendientes de resolver antes de abrir a clientes

- Autenticación, privacidad y separación de datos por cliente.
- Copias de seguridad de base de datos y fotos.
- HTTPS, despliegue siempre disponible y configuración del túnel del dominio.
- Recibos actuales son comprobantes internos de servicio; no documentos tributarios.
- La fecha del encabezado inicial de la demo está fija y deberá usar fecha local dinámica.

- Actualizado el 8 de diciembre de 2026: Configuración permite añadir enlaces de Instagram, Facebook y X. El pie del portal muestra sus iconos solo si se configuraron; se guardan en la preferencia local del navegador, y los enlaces externos abren de forma segura en otra pestaña. La compilación de producción con `npm run build` finalizó correctamente. La persistencia sigue siendo local a este navegador hasta implementar backend y base de datos.
- Ajuste del 8 de diciembre de 2026: la bandeja de Chats ahora ocupa el alto disponible de la ventana y mantiene el encabezado/compositor visibles; el desplazamiento queda dentro del historial de mensajes. En pantallas con poca altura, la barra lateral puede desplazarse y el recuadro de soporte ya no se superpone a Configuración. Compilación `npm run build` correcta.
- Mejora en la pestaña Chats (8 dic. 2026): reducida la columna de conversaciones y el encabezado para dar más ancho/alto al hilo; los mensajes usan burbujas más anchas y texto algo mayor. El cambio está limitado a la bandeja de Chats y no toca la burbuja flotante. `npm run build` correcta.
- Controles flotantes reorganizados (8 dic. 2026): chat queda como botón independiente y modo oscuro/tamaño de texto pasan a una base de vidrio horizontal compacta a su lado; en móvil se eleva sobre la navegación inferior. No se cambió la burbuja ni su comportamiento. `npm run build` correcta.
- Disposición actualizada (8 dic. 2026): la barra de preferencias queda en vertical, con los controles de tema y texto apilados justo encima del botón flotante de chat. `npm run build` correcta.
- Pulido visual liquid glass (8 dic. 2026): controles flotantes acercados al borde derecho con margen para área segura del dispositivo. Reforzadas sombras exteriores/interiores, reflejos claros y desenfoque/saturación de cristal en tarjetas, paneles, navegación y controles; variantes separadas para tema oscuro. `npm run build` correcta.
- Acabado visual según referencia del usuario (8 dic. 2026): fondo suave azul/blanco con luz ambiental; tarjetas y controles más transparentes, con reflejos especulares, bordes iluminados, desenfoque saturado y sombras internas/externas para volumen. El modo oscuro tiene sus propias capas de brillo para conservar contraste. Mantiene brillo respetuoso de movimiento existente. `npm run build` correcta.
- Extensión del acabado de vidrio (8 dic. 2026): panel y tarjetas de notificaciones ahora tienen tintes translúcidos y reflejos, con estado no leído resaltado; se aplicó profundidad también al modal, avisos temporales, cabecera del chat y burbuja flotante. Hay variantes para modo oscuro. `npm run build` correcta.
- Panel de notificaciones corregido (8 dic. 2026): queda anclado bajo la barra superior, con altura máxima limitada al viewport; cuando hay muchos avisos, se desplaza la lista dentro del panel y el encabezado/acción permanecen visibles. Ajuste responsivo incluido. `npm run build` correcta.
- Capa de eco visual (8 dic. 2026): se duplica solo como copia decorativa no interactiva el contenido de la página actual, detrás del contenido activo, con desenfoque y un desfase leve para que se perciba a través de las superficies translúcidas sin competir con el texto nítido. Se eliminan IDs duplicados y se deshabilitan animaciones en la copia. `npm run build` correcta.
- Ajustes tras la revisión visual (8 dic. 2026): aumentado el eco de fondo desenfocado y sincronizado con el desplazamiento interior para que sea perceptible a través del cristal. En Servicios, Cotizaciones y Finanzas el encabezado principal queda fijo; el área inferior hace scroll dentro del viewport, como la bandeja de Chats. `npm run build` correcta.
- Refinamiento del eco y títulos (8 dic. 2026): aumentada un poco la presencia del contenido duplicado desenfocado en claro y oscuro; títulos de Servicios, Cotizaciones y Finanzas reducidos y limitados para mantener una escala más compacta también con texto grande. `npm run build` correcta.
- Encabezados compactados (8 dic. 2026): en Servicios, Cotizaciones y Finanzas se ocultaron las líneas introductorias, se redujeron márgenes/alto del encabezado y el botón; el área desplazable gana espacio visible en desktop y móvil.
- Eco visual resaltado (8 dic. 2026): elevado a 52% en tema claro y 40% en oscuro, con menor blur, más contraste/saturación y desfase adicional; ajustes equivalentes para móvil.

## Etapa de acceso y Supabase — 8 dic. 2026

- Añadido cliente opcional `@supabase/supabase-js`; sin variables de conexión la app sigue en modo demo local.
- Añadidas pantallas de registro (nombre, correo, contraseña y moneda) e inicio de sesión con Supabase Auth. Los perfiles se crean como cliente; el panel del cliente muestra sus solicitudes, permite crear una y consulta cambios al actualizar.
- Preparado el panel administrador para cargar solicitudes desde Supabase y guardar cambios de estado/precios básicos.
- Añadido `supabase/schema.sql` con perfiles, solicitudes y RLS; cada cliente solo lee sus solicitudes, y el rol admin se controla desde el perfil. `promote-first-admin.sql` permite promover la primera cuenta desde SQL Editor.
- `.env.local` está creado, vacío y excluido por `.gitignore`. Falta que el usuario complete `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`, ejecute el esquema en Supabase y promueva su cuenta; hasta esos pasos no existe conexión remota activa.
- Todavía no sincronizan con Supabase fotos, chat, configuración de marca/bot ni notificaciones en tiempo real; siguen como siguiente etapa.
- `npm run build` correcta.

## Registro y datos de contacto — 8 dic. 2026

- El registro pide correo, teléfono obligatorio, dirección opcional, moneda, contraseña y confirmación; permite nombre personal, empresa o ambos, pero no deja vacíos los dos. Añadidos controles de mostrar/ocultar contraseña y aviso accesible de Bloq Mayús.
- `profiles` almacena nombre, empresa, correo, teléfono, dirección y moneda. El trigger de Auth valida nombre/empresa y teléfono y crea el perfil cliente.
- Las solicitudes enlazan con el perfil para que el administrador vea correo/teléfono/dirección. Las cotizaciones requieren correo en su formulario y ofrecen `mailto:` para preparar el mensaje; el envío automático requiere integrar un proveedor SMTP.
- Añadida migración `supabase/update-registration-fields.sql` para la base existente; actualizar también `schema.sql` para proyectos nuevos. Ejecutar la migración existente antes de volver a iniciar sesión con la app actualizada.
- La configuración del bot/chat sigue en `localStorage`; no es necesaria para el registro y requiere una etapa propia para persistir y compartir ajustes con Supabase. Mensajes y chat tampoco se sincronizan entre cuentas aún.
- `npm run build` correcta.

## Gemini configurado y PWA — 9 dic. 2026

- La clave de Gemini proporcionada por el usuario se guardó únicamente como `GEMINI_API_KEY` en `.env.local`, que está ignorado por Git. No se incluyó en código ni en `dist/`; reiniciar Vite para que el servidor la lea.
- Añadido manifiesto PWA, iconos PNG (incluido maskable y Apple touch icon), metadatos iOS y registro de service worker solo en producción.
- El service worker almacena el shell y los recursos estáticos para la apertura de la interfaz; excluye APIs y datos privados de Supabase/Gemini. No habilita operaciones offline ni envío de datos sin conexión.
- Documentada instalación desde Android/Chrome, escritorio e iOS Safari. Publicación debe usar HTTPS; el dominio bajo Cloudflare puede servirla de forma segura una vez desplegada.
- Verificación: `npm run build` correcta; manifiesto y service worker presentes en `dist`; la clave no aparece en los recursos compilados; `.env.local` está ignorado.

## Recuperación de contraseña — 9 dic. 2026

- Quitado el texto inferior de privacidad sobre Supabase en registro/login.
- Añadido enlace ¿Olvidaste tu contraseña?: solicita recuperación usando el correo y envía el enlace con `redirectTo` al dominio actual vía Supabase Auth.
- Se maneja el evento `PASSWORD_RECOVERY` y muestra formulario para nueva contraseña con confirmación, ojo de visibilidad y aviso de Bloq Mayús. Al actualizar, se cierra la sesión y vuelve al acceso con confirmación.
- El mensaje de solicitud evita confirmar si el correo está registrado. El enlace requiere que el origen (localhost o dominio publicado) esté permitido en Supabase Authentication → URL Configuration.
- `npm run build` correcta.
