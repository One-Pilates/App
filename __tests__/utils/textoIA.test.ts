import {
  aparaEspacosDasLinhas,
  converterTitulos,
  ehSeparadorTabela,
  itemDeLista,
  linhaDeRotulo,
  removerTags,
  semBarrasFinais,
  temTagHtml,
} from "@/utils/textoIA";

describe("textoIA", () => {
  test("removerTags tira as tags e mantém o texto", () => {
    expect(removerTags("<strong>Sala:</strong> 3")).toBe("Sala: 3");
    expect(removerTags("a < b e <> c")).toBe("a  c"); // igual à regex antiga <[^>]+>
    expect(removerTags("x <> y")).toBe("x <> y");
    expect(removerTags("sem tags")).toBe("sem tags");
    expect(removerTags("abre <b sem fechar")).toBe("abre <b sem fechar");
  });

  test("aparaEspacosDasLinhas tira só espaços das pontas de cada linha", () => {
    expect(aparaEspacosDasLinhas("  a  \n b\n\tc ")).toBe("a\nb\n\tc");
  });

  test("semBarrasFinais", () => {
    expect(semBarrasFinais("http://x:8080//")).toBe("http://x:8080");
    expect(semBarrasFinais("http://x")).toBe("http://x");
    expect(semBarrasFinais("///")).toBe("");
  });

  test("ehSeparadorTabela reconhece a linha de traços", () => {
    expect(ehSeparadorTabela("| --- | :---: |")).toBe(true);
    expect(ehSeparadorTabela("---|---")).toBe(true);
    expect(ehSeparadorTabela("| a | b |")).toBe(false);
    expect(ehSeparadorTabela("| - |")).toBe(false);
    expect(ehSeparadorTabela("||")).toBe(false);
  });

  test("converterTitulos troca títulos Markdown por h3", () => {
    expect(converterTitulos("### Resumo\ntexto")).toBe("<h3>Resumo</h3>\ntexto");
    expect(converterTitulos("  ***Destaque***  ")).toBe("<h3>Destaque</h3>");
    expect(converterTitulos("#semespaco")).toBe("#semespaco");
    expect(converterTitulos("####### sete")).toBe("####### sete");
    expect(converterTitulos("***a*b***")).toBe("***a*b***");
    expect(converterTitulos("# ")).toBe("# ");
  });

  test("itemDeLista separa listas com e sem número", () => {
    expect(itemDeLista("- item")).toEqual({ tipo: "ul", texto: "item" });
    expect(itemDeLista("  • ponto ")).toEqual({ tipo: "ul", texto: "ponto" });
    expect(itemDeLista("12. doze")).toEqual({ tipo: "ol", texto: "doze" });
    expect(itemDeLista("3) três")).toEqual({ tipo: "ol", texto: "três" });
    expect(itemDeLista("-sem espaço")).toBeNull();
    expect(itemDeLista("1.5 valor")).toBeNull();
    expect(itemDeLista("- ")).toBeNull();
    expect(itemDeLista("")).toBeNull();
  });

  test("linhaDeRotulo lê <strong>Rótulo:</strong> valor", () => {
    expect(linhaDeRotulo("<strong>Sala:</strong> Grande 1")).toEqual({ rotulo: "Sala", valor: "Grande 1" });
    expect(linhaDeRotulo("<b>Horário</b>: 9h")).toEqual({ rotulo: "Horário", valor: "9h" });
    expect(linhaDeRotulo("<strong>Sem dois pontos</strong> x")).toBeNull();
    expect(linhaDeRotulo("texto comum")).toBeNull();
    expect(linhaDeRotulo("<strong> :</strong> x")).toBeNull();
  });

  test("temTagHtml", () => {
    expect(temTagHtml("<p>oi</p>")).toBe(true);
    expect(temTagHtml("a < b")).toBe(false);
  });
});
