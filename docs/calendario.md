# Agenda (calendários)

O dashboard lê calendários através do **link iCal (ICS)**. Funciona com Google Calendar, iCloud, Outlook e outros. Podes juntar vários (por exemplo o teu, o partilhado e o do trabalho).

## Google Calendar

**No PC, no browser:**

1. Abre <https://calendar.google.com>.
2. Do lado esquerdo, passa o rato pelo calendário → três pontos → **Definições e partilha**.
3. Desce até **Integrar calendário**.
4. Copia o **Endereço secreto no formato iCal** (termina em `basic.ics`).

Este link dá acesso ao calendário a quem o tiver: não o partilhes. No dashboard ele fica guardado só no servidor e nunca vai para o telemóvel.

Para um calendário partilhado contigo, faz o mesmo nesse calendário. Se não aparecer o endereço secreto, quem o criou tem de te dar permissão para “Fazer alterações e gerir a partilha”.

## iCloud

No iPhone: **Calendário → Calendários → (i) ao lado do calendário → Calendário público**. Copia o link (começa por `webcal://`; o dashboard trata disso).

## Outlook / Microsoft 365

Em Outlook na web: **Definições → Calendário → Calendários partilhados → Publicar um calendário** → escolhe o calendário e “Pode ver todos os detalhes” → copia o link **ICS**.

## Configurar no admin

Em **Admin → Calendário** → **+ Calendário**: dá um nome (aparece por baixo de cada evento) e cola o link. Carrega em **Guardar**.

Os calendários são lidos a cada 10 minutos (podes mudar em **Admin → Intervalos**). O Google pode demorar até algumas horas a atualizar o link iCal depois de criares um evento.
