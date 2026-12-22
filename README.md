# Oktopusjäger · versão de teste

App das cartas e fichas da mesa de Tormenta 20 (Season 01). Esta é a versão de **teste**. O site oficial continua em oktopuscards.netlify.app.

## O que tem de novo
- **Criar carta:** a última carta do baralho, "+ Nova carta". Pode ser herói, parceiro/animal (ligado a outro personagem) ou NPC.
- **Brilho por patamar:** 1–4 Iniciante (fosco) · 5–10 Veterano (holográfico) · 11–16 Campeão (dourado) · 17–20 Lenda (prismático animado).
- **Brilho especial que o mestre dá:** Dourada, Rubra, Mágica, Sombria (no botão ⋯ da carta).
- **Morte:** ⋯ → Marcar como morto. A carta estilhaça e fica cinza. Dá para reviver.
- **Sem paralaxe:** a carta continua 3D, com uma imagem só.

## Imagem da carta
- Formato em pé, proporção **3:5**. Ideal **900 × 1500 px**.
- JPG, PNG ou WebP. O app recorta, comprime e envia sozinho.
- Deixe o rosto na parte de cima: a parte de baixo fica sob o nome e a história.

## Técnica
Página estática (`index.html`) com dados no Supabase (tabelas `t_fichas` e `t_cartas` e o armazenamento de imagens `cartas`), separados do site oficial.
