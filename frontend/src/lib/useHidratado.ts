import { useEffect, useState } from "react";

/** true somente depois que o React assumiu o componente no navegador. */
export function useHidratado(): boolean {
  const [hidratado, setHidratado] = useState(false);
  useEffect(() => setHidratado(true), []);
  return hidratado;
}
