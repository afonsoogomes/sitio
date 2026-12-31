# Maquete do sítio

Maquete 3D em corte da casa, o projeto geral do sítio: planta, elétrica, hidráulica, móveis e o que mais vier.
No ar em https://sitio.afonso.tech

## Como usar

- **Passeio** (padrão): arraste para olhar, use as setas ou WASD para andar.
- **3D** e **Planta**: visão geral da casa.
- **Camadas**: liga e desliga cada categoria (elétrica, segurança, água, móveis, quintal e árvores, telhado). Para criar outra, acrescente uma linha em `CAMADAS`.
- Toque em um ponto para ver tipo, cômodo, altura e observação.

Controles do passeio:

- **Correr**: botão na tela, ou segure Shift.
- **Abaixar**: botão na tela, ou tecla C.
- **Mouse**: no computador, um botão alterna entre olhar arrastando e olhar
  seguindo o mouse (Esc solta).

## Como editar

Tudo está em `maquete.html`. Os pontos elétricos ficam na lista JSON
`pontos`, no começo do arquivo. Em tomadas e interruptores, `"modulos": 2`
indica duas tomadas ou duas teclas na mesma placa.

Os conduítes já confirmados ficam na lista `conduites`, logo abaixo, um por
linha: `{"de":"T10","para":"T3"}`. Com `"para":"forro"`, o conduíte sobe até o forro. Com `"cano":true`, é um cano de água e o `via` é o caminho. Ao tocar em um dos pontos, o caminho aparece
em amarelo, as paredes por onde passa ficam meio transparentes, com um botão para ir até a outra ponta.

Para testar no computador:

```bash
python3 -m http.server 8765
```

Depois abra http://localhost:8765/maquete.html

As medidas e posições são estimativas feitas a partir de fotos. Confira no local.

## Consultas por agentes (MCP e WebMCP)

- **MCP local** (`mcp/servidor.mjs`, sem dependências; as consultas precisam só de Node, e o print também do Google Chrome e de internet): `resumo`, `listar_pontos`, `detalhar_ponto`, `cameras` e `tirar_print`. O `.mcp.json` já o registra no Claude Code aberto nesta pasta. Lê o `maquete.html` local.
- **WebMCP**: a própria página registra as mesmas consultas (e `mostrar_na_tela`) em navegadores que já têm essa API experimental.
