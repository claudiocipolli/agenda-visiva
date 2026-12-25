import { Striscia } from "./marchio";

/** Fascia di apertura delle pagine di accesso, con le carte appese al bordo. */
export function Palco({ titolo, children }: { titolo: string; children?: React.ReactNode }) {
  return (
    <div className="palco">
      <h1>{titolo}</h1>
      {children}
      <Striscia />
    </div>
  );
}
