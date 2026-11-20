# Multiplayer cooperativo em Alvamar

## Escopo e experiência

Primeira versão online cooperativa para dois jogadores com sala privada por convite. Inclua criar, entrar, sair e reconectar, com estado da conexão e mensagens compreensíveis. Os dois andam, voam e veem cavaleiro, dragão, animações, estado de nado, pesca e combate um do outro. Co-op inclui uma missão compartilhada do cais até o estaleiro e o encontro final. Cada jogador conserva seu próprio vínculo e inventário dentro da sala. Use um perfil independente para as sessões online. O solo continua local. PvP, matchmaking, arquipélago e migração de anfitrião ficam fora da primeira versão.

## Base técnica

Separe a simulação serializável da renderização Three.js. Use servidor de sala dedicado, WebSocket e protocolo versionado com contratos compartilhados em TypeScript. Clientes enviam intenções numeradas, não posições finais, dano, recompensas ou inventário. Valide formato, frequência, estado e alcance no servidor. O servidor mantém o relógio da sala, posição, encontros, estado do estaleiro, progresso e itens. Use snapshots e interpolação remota, com predição e reconciliação no jogador local onde exigido para preservar a resposta do voo. Permita rodar servidor e frontend juntos em desenvolvimento e documente o endpoint HTTPS/WSS configurável para produção. Guarde o token de reconexão conforme a sessão, sem depender do código de convite como identidade.

Modelos de domínio usam IDs estáveis e comandos de recompensa idempotentes. Guarde progresso do mundo por sala e estado individual por jogador dentro da sala. Carregue snapshot completo ao entrar ou reconectar e deduplique pedidos repetidos. Defina limite de vagas, janela de reconexão e política de persistência da sala antes de conectar os fluxos de missão. A abertura de uma missão pode ter objetivos individuais de vínculo e objetivos compartilhados de reparo e defesa. Um jogador que entra atrasado deve ver o cais no estado atual e conseguir cumprir sua introdução. No co-op, pausa e câmera lenta pertencem ao cliente local, sem parar o relógio dos demais.

## Sequência e aceitação

1. Sala e presença em dois navegadores, incluindo reconexão e entrada tardia.
2. Caminhada e voo sincronizados, com montagem e transição aquática. Mostre divergências no debug.
3. Pesca, combate e recompensas com servidor autoritativo. Simule dois jogadores tentando capturar no mesmo ponto e repetição de mensagens. Cada recompensa elegível entra uma vez.
4. Missão do estaleiro e defesa da enseada sincronizadas. Ambos veem o barco lançado e voltam ao mesmo estado após reconectar.

Execute fluxo com dois clientes reais, desconexão durante missão e latência simulada. Teste mensagens inválidas, sala cheia e retomada na água. Documente o comportamento no encerramento do servidor e o que foi medido. Confirme que / e o modo solo de /3d/ continuam funcionando.
