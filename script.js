const images=['1002964100.jpg','1002964098.jpg','1002964113.jpg','1002964112.jpg','1002964111.jpg','1002964110.jpg','1002964109.jpg','1002964108.jpg','1002964101.jpg','1002964099.jpg'];
const viewer=document.querySelector('#viewer');
const gallery=document.querySelector('#gallery');
viewer.querySelector('.close').addEventListener('click',()=>viewer.close());
viewer.addEventListener('click',e=>{if(e.target===viewer)viewer.close()});
images.forEach((name,i)=>{const b=document.createElement('button'),img=document.createElement('img');b.type='button';img.src='assets/'+name;img.alt='Heavy Land 6.2 — captura '+(i+1);img.loading='lazy';b.append(img);b.addEventListener('click',()=>{viewer.querySelector('img').src=img.src;viewer.querySelector('img').alt=img.alt;viewer.showModal()});gallery.append(b)});
