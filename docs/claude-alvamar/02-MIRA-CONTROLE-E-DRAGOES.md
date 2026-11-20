# Mira, controle e dragões

## P0 — Corrigir a mira

Reproduza em terceira pessoa no voo e em solo. Exercite alvo central, lateral, cruzando, fora do cone, atrás de obstáculo, junto à câmera e troca durante carga. Registre o raio da câmera, a origem real do projétil, o ponto de mira e a seleção assistida em modo de debug.

Calcule um ponto de mira com raio da câmera através da retícula e limite por alcance. A origem real do tiro montado vem de um ponto de boca coerente com pose, escala e orientação. Calcule o vetor desse ponto até o ponto mirado e faça a colisão sair da origem real, inclusive com cobertura próxima. Use a mesma solução para tiro rápido e carregado, respeitando as diferenças do projétil. Em solo, preserve os golpes corpo a corpo e a defesa e ajuste apenas as ações que realmente usam mira.

A assistência deve selecionar apenas alvos vivos, visíveis, dentro de alcance e de um cone configurável. Pontue pela distância angular e dê estabilidade à seleção ao cruzar alvos. Solte a assistência quando o alvo sai dos limites ou se torna inválido. Ofereça desligado, leve e padrão. Evite puxar a câmera bruscamente. A retícula indica carga, alvo assistido e bloqueio próximo quando aplicável.

Teste a pé e montado com mouse, controle e toque. O disparo sem assistência segue a retícula, cobertura bloqueia o tiro, o alvo atrás do jogador fica fora da seleção e dois alvos cruzando não provocam alternância a cada quadro. Teste colisão também em FPS baixo e projétil rápido.

## Controle e HUD

Abstraia ações do dispositivo e reaproveite remapeamento e tratamento de zona morta do 2D onde fizer sentido. Padrão sugerido: esquerdo move/pilota, direito olha, A pula/decola, Y interage, X ataca, B esquiva, gatilhos aceleram/freiam no voo. Reserve ações explícitas para disparar, montar, mergulhar e emergir, com prompts e sem conflitos no mesmo contexto. Ofereça opções de sensibilidade, inversão, zona morta e tremor. Trate reconexão e troca de dispositivo sem estado preso.

Tela inicial, personagem, pausa, diário, mapa, loja e mochila precisam de foco inicial, foco visível, confirmação e voltar. Teste do boot até a conversa com Ragna usando só controle. Preserve toque e teclado/mouse.

## Sprites HD-2D

Primeiro refine o Marulho. Use silhueta alongada, cauda reconhecível, membranas claras e uma postura própria de descanso. Adicione diagonais em todas as direções necessárias e histerese de direção para reduzir oscilação. Preserve variação de fenótipo, pontos dos pés e da sela, oclusão e pixel art. Anime repouso, caminhada, carinho, batida de asas, planeio, curva, frenagem, pouso, nado e saída da água. Compare captura de frente, costas, lado e diagonais, com e sem cavaleiro. Reutilize atlas, espelhamento quando fizer sentido e carregamento sob demanda. Use o Marulho como referência para um segundo dragão, o hostil da enseada.
