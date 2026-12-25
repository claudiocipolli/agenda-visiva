import Link from "next/link";
import { Marchio } from "./marchio";

export function Testata() {
  return (
    <header className="testata">
      <div>
        <Link className="marchio" href="/"><Marchio />Agenda visiva</Link>
        <Link href="/account">Il mio account</Link>
      </div>
    </header>
  );
}
