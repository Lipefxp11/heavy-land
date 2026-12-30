# Perfis conectados e presença — HEAVY LAND 6.5.0

1. No projeto Firebase **heavy-land**, confirme que Authentication → Sign-in method → Anonymous está habilitado. Não desative os métodos atuais.
2. Em Firestore Database → Rules, **adicione apenas o bloco abaixo** dentro de `match /databases/{database}/documents`, mantendo `isAdmin()`, reports, players, publicConfig e todas as regras existentes. Revise se não há regras mais permissivas que sobreponham estas. Não use modo de teste nem acesso público.
3. Publique as regras e teste com um perfil conectado no candidato privado. Não inclua chaves privadas ou senhas no site.

```text
match /gameProfiles/{uid} {
  function ownAnonymous() {
    return request.auth != null && request.auth.uid == uid
      && request.auth.token.firebase.sign_in_provider == 'anonymous';
  }
  function aliasOK(value) {
    return value is string && value.size() >= 2 && value.size() <= 26
      && value.matches('^[A-Za-zÀ-ÖØ-öø-ÿ0-9 _.-]+$');
  }
  function clientFieldsOK() {
    let d = request.resource.data;
    return d.keys().hasAll(['alias', 'platform', 'version', 'linkedAt'])
      && d.keys().hasOnly(['alias', 'platform', 'version', 'linkedAt', 'lastPlayed', 'managedAlias'])
      && aliasOK(d.alias)
      && d.platform in ['android', 'ios', 'web', 'pc']
      && d.version is string && d.version.matches('^[0-9]{1,5}[.][0-9]{1,5}[.][0-9]{1,5}$')
      && d.linkedAt is timestamp
      && (!('lastPlayed' in d) || d.lastPlayed is timestamp);
  }
  allow read: if isAdmin() || ownAnonymous();
  allow create: if ownAnonymous() && clientFieldsOK()
    && !('managedAlias' in request.resource.data)
    && request.resource.data.linkedAt == request.time
    && (!('lastPlayed' in request.resource.data) || request.resource.data.lastPlayed == request.time);
  allow update: if (ownAnonymous() && clientFieldsOK()
    && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['alias', 'platform', 'version', 'lastPlayed'])
    && (!request.resource.data.diff(resource.data).affectedKeys().hasAny(['lastPlayed'])
      || (request.resource.data.lastPlayed == request.time
        && (!('lastPlayed' in resource.data)
          || request.time >= resource.data.lastPlayed + duration.value(45, 's')))))
    || (isAdmin() && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['managedAlias'])
      && (request.resource.data.managedAlias == '' || aliasOK(request.resource.data.managedAlias)));
  allow delete: if ownAnonymous() || isAdmin();
}
```

O painel lista perfis conectados, não contas de login local nem usuários da coleção players. A edição de apelido conectado não altera senhas, login, inventário ou progresso. Não há leitura pública dos documentos. A estimativa de ativos usa lastPlayed dos últimos 120 segundos, contado no servidor Firestore; o cliente envia apenas se estiver em jogo com a aba em primeiro plano, a cada 60 s. Perfis que não consentiram, versões anteriores e partidas offline não entram na contagem. Não é um sistema antifraude ou uma contagem de pessoas únicas. O admin deve acessar só os dados necessários, não publicar apelidos ou identificadores, e respeitar pedidos de remoção. Revisar retenção de perfis inativos periodicamente.


## 6.5.1 — Contagem automática e anônima

Mantenha as regras anteriores e insira este bloco dentro de `match /databases/{database}/documents`. O contador só escreve o horário do servidor em um documento por sessão anônima, sem vincular apelidos, perfil local, senha, dispositivo, IP ou progresso. O console consulta somente o total recente (120 s) e não lista identificadores. As sessões encerradas saem do total por idade; faça limpeza periódica dos documentos inativos, sem excluir perfis conectados. O contador não é antifraude, não é contagem de pessoas únicas e não inclui clientes offline ou versões antigas. Nenhuma alteração de regras deve ser publicada sem revisão e teste no Firebase.

```text
match /gamePresence/{uid} {
  function ownSession() {
    return request.auth != null
      && request.auth.uid == uid
      && request.auth.token.firebase.sign_in_provider == 'anonymous';
  }
  function timestampOnly() {
    return request.resource.data.keys().hasAll(['lastPlayed'])
      && request.resource.data.keys().hasOnly(['lastPlayed'])
      && request.resource.data.lastPlayed == request.time;
  }
  allow read: if isAdmin();
  allow create: if ownSession() && timestampOnly();
  allow update: if ownSession() && timestampOnly()
    && request.time >= resource.data.lastPlayed + duration.value(45, 's');
  allow delete: if isAdmin() || ownSession();
}
```
