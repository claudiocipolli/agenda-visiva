/**
 * Chrome può offrire l'installazione prima che la pagina sia pronta:
 * questo script, nel layout, conserva l'offerta per il pulsante.
 */
export const ASCOLTA_INSTALLA = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.eventoInstalla=e;dispatchEvent(new Event("installa"))});addEventListener("appinstalled",function(){window.eventoInstalla=undefined;dispatchEvent(new Event("installa"))})`;
