import {StaffQuotes} from './staff-quotes';
export const dynamic='force-dynamic';
export const metadata={title:'Custom Clay staff quotes | Loop & Little'};

export default function StaffQuotePage(){
 return <main className="section-stack">
  <div className="heading"><a className="underline note" href="/#account">Loop &amp; Little account</a><span className="eyebrow">Staff workspace</span><h1>Custom Clay requests</h1><p className="muted">Set the price, deposit and lead time. Published quotes appear in the customer’s account. No email is sent.</p></div>
  <StaffQuotes/>
 </main>;
}
