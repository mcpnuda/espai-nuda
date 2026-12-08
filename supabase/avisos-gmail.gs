// Espai Nuda · avisos per correu
//
// Aquest script viu al teu compte de Gmail (script.google.com). Quan una professional reserva o
// cancel·la una hora, la base de dades li envia el text de l'avís i ell te'l fa arribar per correu,
// des del teu propi Gmail i al teu propi Gmail. No cal cap altre servei ni cap clau.
//
// Com instal·lar-lo: segueix la guia (apartat «Avisos per correu»).

function doPost(e) {
  var avis = JSON.parse(e.postData.contents);
  if (!avis.subject || !avis.body) {
    return ContentService.createTextOutput('falta el text');
  }
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: avis.subject,
    body: avis.body,
    name: 'Espai Nuda',
  });
  return ContentService.createTextOutput('ok');
}

// Per provar-lo des de l'editor: tria «provaAvis» a dalt i prem «Executa».
function provaAvis() {
  doPost({ postData: { contents: JSON.stringify({ subject: 'Espai Nuda · prova', body: "L'script funciona." }) } });
}
