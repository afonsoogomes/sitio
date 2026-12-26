# Maquete elétrica do sítio

Maquete 3D em corte da casa, para orientar a troca da fiação elétrica.
No ar em https://sitio.afonso.tech

## Como usar

- **Andar na casa** (padrão): arraste para olhar, use as setas ou WASD para andar.
- **Vista 3D** e **Vista Superior 2D**: visão geral da casa.
- Toque em um ponto para ver tipo, cômodo, altura e observação.

## Como editar

Tudo está em `maquete-eletrica.html`. Os pontos elétricos ficam na lista JSON
`pontos`, no começo do arquivo. Em tomadas e interruptores, `"modulos": 2`
indica duas tomadas ou duas teclas na mesma placa.

Para testar no computador:

```bash
python3 -m http.server 8765
```

Depois abra http://localhost:8765/maquete-eletrica.html

As medidas e posições são estimativas feitas a partir de fotos. Confira no local.
