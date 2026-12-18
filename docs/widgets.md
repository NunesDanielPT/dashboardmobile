# Criar um widget novo

Os widgets estão todos em [`publico/js/widgets.js`](../publico/js/widgets.js). Cada um é uma entrada no objeto `WIDGETS`:

```js
meu_widget: {
  nome: 'O meu widget',                 // nome que aparece no admin
  html: (w, C) => `<h3>Título</h3><div class="grande" data-c="v">—</div>`,
  atualizar(el, E, C, w) {              // corre a cada atualização
    el.querySelector('[data-c=v]').textContent = E.servidor?.cpu.toFixed(0) + '%';
  }
}
```

- `w` é a definição do widget na página (tipo, tamanho, título, opção).
- `C` é a configuração pública (aparência, nomes, câmaras…).
- `E` é o estado que vem do servidor: `servidor`, `stacks`, `tempo`, `sala`, `gaming`, `agenda`.

Assim que guardares o ficheiro e atualizares a imagem, o widget aparece na lista do admin.

## Classes de estilo prontas

| Classe | Para quê |
|---|---|
| `grande` | número principal |
| `medio` | número secundário |
| `sub` | texto pequeno e mais apagado |
| `barra` com um `<i>` lá dentro | barra de progresso (largura em %) |
| `grafico` num `<svg>` | gráfico de linha (usa a função `grafico` dentro do widgets.js) |
| `lista` num `<ul>` | lista com pontos de estado (`ponto`, `ponto mal`) |

## Nova fonte de dados

Para dados que ainda não existem:

1. Cria `servidor/fontes/a_minha_fonte.js` com uma função `recolher(config)` que devolve os dados.
2. Em `servidor/index.js`, acrescenta-a com `agendar('nome', intervalo, async () => { estado.nome = await ... })`.
3. Usa `E.nome` no widget.
