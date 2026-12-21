/**
 * Evita envíos duplicados de una misma operación.
 *
 * Un `useState` para "enviando" no basta: dos clics (o Enter + clic) en el mismo
 * tick de eventos leen el valor anterior. Esta guarda es síncrona.
 *
 * `run` devuelve `undefined` y NO ejecuta la tarea si ya hay otra en curso.
 */
export interface SingleFlight {
  run<T>(task: () => Promise<T>): Promise<T> | undefined;
  readonly busy: boolean;
}

export function createSingleFlight(): SingleFlight {
  let busy = false;

  return {
    get busy() {
      return busy;
    },
    run<T>(task: () => Promise<T>): Promise<T> | undefined {
      if (busy) return undefined;

      busy = true;
      return task().finally(() => {
        busy = false;
      });
    },
  };
}
