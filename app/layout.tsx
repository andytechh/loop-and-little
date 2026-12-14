import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'Loop & Little | Clay keychains',description:'A small collection of handmade clay keychains.',robots:{index:false,follow:false}};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en-PH"><body>{children}</body></html>;}
