// El visor integrado de una app (correo, redes) no permite usar la cámara con el SDK.
// No mostramos la liga para copiarla: el navegador no la conoce (vive en una cookie
// HttpOnly). El empleado la vuelve a abrir desde su correo en Chrome o Safari.
export function InAppBrowserNotice() {
  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">
        Abre este enlace en tu navegador
      </h1>
      <p>
        Estás viendo esta página dentro de otra aplicación y desde aquí no se
        puede usar la cámara. Abre el menú de la aplicación (normalmente ⋯ o
        «compartir») y elige «Abrir en el navegador», o abre la liga de tu
        correo directamente en Chrome (Android) o Safari (iPhone).
      </p>
    </main>
  );
}
