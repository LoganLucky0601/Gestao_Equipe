import type {Metadata} from "next";
import "./globals.css";
export const metadata:Metadata={title:"Rullus | Gestão de Prestadores",description:"Cadastro e gestão de equipes de eventos"};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="pt-BR"><body>{children}</body></html>}
