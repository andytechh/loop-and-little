import {notFound} from 'next/navigation';
import {CUSTOMER_EMAIL,customerPreview} from '../../lib/preview-customer';
import {TestInbox} from './test-inbox';
export const dynamic='force-dynamic';
export default function Page(){
 if(!customerPreview())notFound();
 return <TestInbox email={CUSTOMER_EMAIL}/>;
}
