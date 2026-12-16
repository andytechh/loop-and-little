'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {money,type Product} from '../lib/catalog';

const labels={small:'Small Hirono',large:'Large Hirono',random:'Surprise design'};
export const productLink=(slug:string,fromSearch=false)=>'#product?item='+encodeURIComponent(slug)+(fromSearch?'&from=search':'');
export function ProductDetails({product,comparison,art,canBuy,cartQuantity,onAdd,fromSearch}:{product:Product;comparison?:Product;art:ReactNode;canBuy:boolean;cartQuantity:number;onAdd:(count:number)=>void;fromSearch:boolean}){
 const [selected,setSelected]=useState(1);
 const title=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{title.current?.focus({preventScroll:true});},[]);
 const available=Math.max(0,Math.min(product.stock,10)-cartQuantity);
 const quantity=available?Math.min(selected,available):1;
 const out=product.stock<=0;
 return <section className="section-stack">
  <div className="product-trail"><a className="underline" href={fromSearch?'#search':'#shop'}>{fromSearch?'Back to search':'Back to shop'}</a></div>
  <div className="split">
   <div className="detail-art">{art}</div>
   <div className="panel section-stack">
    <div className="product-title"><span className="eyebrow">{labels[product.category]}</span><h1 tabIndex={-1} ref={title}>{product.name}</h1><strong className="product-price">{money(product.price_centavos)}</strong></div>
    <p className="muted">{product.description}</p>
    {product.category==='random'&&<p className="product-context">The maker picks the exact piece. The image is an example.</p>}
    {comparison&&<div className="product-context section-stack">
     <strong>Compare sizes</strong>
     <div className="row flex-wrap"><span>Viewing: {product.name}</span><a className="underline" href={productLink(comparison.slug,fromSearch)}>View {comparison.name} · {money(comparison.price_centavos)}</a></div>
    </div>}
    <p className="note">{out?'Sold out':canBuy?'In stock':'Checkout is off in this preview.'}{canBuy&&cartQuantity>0?' · '+cartQuantity+' in your cart':''}</p>
    {canBuy&&available>0&&<div className="detail-quantity">
     <span>Quantity</span><div className="qty">
      <button type="button" aria-label="Decrease quantity" disabled={quantity<=1} onClick={()=>setSelected(quantity-1)}>−</button>
      <output aria-label="Selected quantity">{quantity}</output>
      <button type="button" aria-label="Increase quantity" disabled={quantity>=available} onClick={()=>setSelected(quantity+1)}>+</button>
     </div>
    </div>}
    <button type="button" className="btn" disabled={!canBuy||available<1} onClick={()=>{onAdd(quantity);setSelected(1);}}>{out?'Sold out':!canBuy?'Checkout unavailable':!available?'Cart limit reached':'Add to cart'}</button>
    {canBuy&&cartQuantity>0&&<a className="underline" href="#cart">View cart</a>}
   </div>
  </div>
 </section>;
}
