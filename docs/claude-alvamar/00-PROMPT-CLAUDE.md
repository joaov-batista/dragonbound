# Claude Code — Dragonbound 3D

Você vai implementar o primeiro capítulo jogável de Dragonbound 3D no repositório https://github.com/joaov-batista/dragonbound.git. Leia os quatro documentos numerados deste pacote. Confira o código atual e as instruções do repositório antes de editar. O protótipo usa Three.js, TypeScript e sprites HD-2D em /3d/. O jogo 2D roda em /.

Trabalhe em incrementos jogáveis e use os sistemas existentes. Primeiro reproduza a mira atual e entregue uma correção verificável. Em seguida entregue controle e menus, sprites do Marulho, pesca e voo aquático, o capítulo de Vigiamar e o co-op. Defina cedo os IDs e eventos que permitirão sincronizar a ilha, e conecte multiplayer por etapas a partir de uma sala com dois clientes. Termine cada incremento antes de ampliar o escopo. Implemente no código e execute os testes.

A visão é uma aventura original de amizade com dragões e voo sobre uma ilha costeira. Use nomes, personagens, arte e música originais. Alvamar é a única ilha desta entrega. Preserve o fluxo solo e os saves antigos. Evite reescrever todo o jogo para acrescentar um sistema.

Para começar, localize src3d/main.ts (loop, missão, save, câmera e voo), input.ts, hud3d.ts, fx3d.ts, dragon3d.ts, views.ts, billboard.ts, world.ts e life3d.ts. Confira também input e áudio compartilhados em src/. Os nomes são referências à versão analisada e podem ter mudado. Use os scripts existentes de typecheck, build, testes e execução local. Acrescente testes de regressão nos pontos descritos nos documentos. Ao fechar uma etapa, relate o que foi implementado, como jogar, resultados dos testes, limitações verificadas e pendências. Classifique testes de controle físico, áudio ouvido e GPU real conforme o que de fato executou.
