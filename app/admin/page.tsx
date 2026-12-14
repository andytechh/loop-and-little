import {notFound} from 'next/navigation';
import {adminEnabled} from '../../lib/admin-auth';
import {Admin} from './admin';
import './admin.css';
export const dynamic='force-dynamic';
export default function AdminPage(){if(!adminEnabled())notFound();return <Admin/>;}
