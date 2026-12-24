import { usePathname } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderizar } from "@/test/renderizar";

import { Encabezado } from "./encabezado";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));

const enLaRuta = (pathname: string) => {
  vi.mocked(usePathname).mockReturnValue(pathname);
  return renderizar(<Encabezado continentes={[]} />);
};

/**
 * La barra se dibuja según la ruta, así que el servidor y el navegador tienen
 * que ver la misma. Si no, React descarta el HTML entero de la portada y la
 * vuelve a dibujar (error 418), y la barra pasa de blanca a transparente.
 */
describe("la barra en la portada", () => {
  beforeEach(() => vi.mocked(usePathname).mockReset());

  it("sale igual cuando Vercel rearma la portada como /index", async () => {
    const enElNavegador = await enLaRuta("/");
    const rearmada = await enLaRuta("/index");

    expect(enElNavegador).toContain("data-transparente");
    expect(rearmada).toBe(enElNavegador);
  });

  it("es sólida en el resto de las páginas", async () => {
    expect(await enLaRuta("/destinos")).not.toContain("data-transparente");
  });
});
