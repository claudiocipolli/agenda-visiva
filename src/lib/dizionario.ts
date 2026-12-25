import type { Categoria } from "./immagini";

// Parole e simboli ARASAAC scelti a mano nel prototipo: hanno la precedenza sulla
// ricerca, perché il primo risultato può essere sbagliato ("calcio" è anche il minerale).
// Formato: "parola,sinonimo,sinonimo numero-del-simbolo".
const SCELTI: Record<Categoria, string> = {
  dove: `scuola 3082|asilo,scuola materna,scuola dell'infanzia 29853|casa 6964|parco,giardinetti 2859|piscina 3142|palestra 24785|ospedale 3116|biblioteca 3065|supermercato 3389|ristorante 10283|cinema 4602|teatro 10284|museo 3132|mare 2925|spiaggia 30518|montagna 2909|zoo 4773|chiesa 3118|farmacia 3313|banca 3062|posta 3086|aeroporto 3053|hotel,albergo 9895|mensa 9824|fattoria 3337|bar 4573|centro diurno 25692|laboratorio 8150`,
  cosa: `calcio,giocare a calcio,partita di calcio,allenamento di calcio 16743|nuoto,nuotare 24903|basket,pallacanestro 10166|pallavolo 10167|tennis 35263|ping pong 35251|rugby 21949|baseball 10165|atletica 22773|judo 21943|karate 21955|scherma 26838|yoga 9098|ginnastica,educazione fisica 32548|danza,ballare,ballo 2652|pattinare,pattinaggio 16837|sciare,sci 16701|arrampicata,arrampicare 26813|equitazione,cavallo,andare a cavallo,ippoterapia 27627|bowling 2283|correre,corsa 2719|bicicletta,bici,andare in bici,andare in bicicletta 2277|colazione,fare colazione 4626|pranzo,pranzare 4611|cena,cenare 4592|merenda,fare merenda 4695|mangiare 2349|gelato 35209|pizza 2527|dottore,medico 2467|visita medica,visita,controllo medico 27142|pediatra 5536|dentista 2733|oculista 2877|analisi del sangue,prelievo 5901|vaccino 7293|medicina,medicine 8163|logopedia 6142|fisioterapia 5998|psicologo,psicologa,psicoterapia 3377|psicomotricità 36614|terapia occupazionale 24821|musica,musicoterapia 24795|pianoforte 2521|chitarra 2417|cantare,canto,coro 2315|compiti,fare i compiti 11228|studiare,studio 2387|matematica 10260|inglese 32705|leggere,lettura 2447|disegnare,disegno 8088|dipingere,pittura 25415|lavoretti 16339|ricreazione,intervallo 27339|giocare,gioco 2439|puzzle 2540|costruzioni,lego 8508|videogiochi,videogioco 21945|televisione,tv 25498|computer 7190|dormire,nanna,andare a letto 2369|svegliarsi,sveglia,alzarsi 8988|riposare,riposo,riposarsi,relax 3299|lavarsi i denti,lavare i denti,denti 2326|lavarsi le mani,lavare le mani 2443|doccia,fare la doccia 2371|bagno,fare il bagno 2271|gabinetto,andare in bagno 2430|vestirsi 2781|pettinarsi 2512|parrucchiere,barbiere,tagliare i capelli 2849|spesa,fare la spesa,comprare 28665|cucinare 2342|pulire,pulizie 3323|telefonare,telefonata 36306|passeggiata,passeggiare,fare una passeggiata,camminare 8651|gita 11396|viaggio,viaggiare 10186|vacanza,vacanze 39446|picnic 10236|pescare,pesca 6592|giardinaggio 37209|compleanno,festa di compleanno 3087|festa 7099|concerto 11584|natale 3134|messa 24189|riunione 8207|lavoro,lavorare 16087|scout 28053|veterinario 11392|tempo libero 11653|attività 8008|andare a scuola 36473|autobus,pullman 2263|scuolabus,pulmino 32370|macchina,auto 2339|treno 2603|metropolitana,metro 2472|taxi 2580|aereo 2264`,
  chi: `mamma 31148|papà,babbo 31146|nonna 2243|nonno 2244|nonni 6876|fratello 2423|sorella 2422|famiglia 2392|amici,amico,amica 2255|maestra,maestro,professoressa,insegnante 2456|educatore,educatrice 33030|infermiera,infermiere 2375|cane 2517`,
};

export const normalizza = (parola: string) =>
  parola.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'").replace(/\s+/g, " ").trim();

const DIZIONARIO = new Map<string, { id: number; categoria: Categoria }>();
for (const [categoria, righe] of Object.entries(SCELTI)) {
  for (const riga of righe.split("|")) {
    const [, parole, id] = riga.match(/^(.*) (\d+)$/)!;
    for (const parola of parole.split(",")) {
      DIZIONARIO.set(normalizza(parola), { id: Number(id), categoria: categoria as Categoria });
    }
  }
}
const PAROLE = [...DIZIONARIO].filter(([p]) => p.length > 3).sort(([a], [b]) => b.length - a.length);

/**
 * Il simbolo della parola, se è fra quelli scelti a mano. Altrimenti quello della parola nota
 * contenuta, prima della stessa categoria: "casa della nonna" è un luogo, quindi "casa".
 */
export function simboloScelto(parola: string, categoria?: Categoria): number | null {
  const cercata = normalizza(parola);
  const esatta = DIZIONARIO.get(cercata);
  if (esatta || !categoria) return esatta?.id ?? null;
  const contenute = PAROLE.filter(([p]) => ` ${cercata} `.includes(` ${p} `));
  return (contenute.find(([, s]) => s.categoria === categoria) ?? contenute[0])?.[1].id ?? null;
}

/** Il tipo di una parola nota: "parco" è un luogo, "papà" una persona. */
export const categoriaNota = (parola: string): Categoria | null => DIZIONARIO.get(normalizza(parola))?.categoria ?? null;
