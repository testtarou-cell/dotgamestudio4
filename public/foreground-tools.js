// Non-destructive foreground extraction from an opaque background.
export function paintForegroundMask(mask,w,h,x,y,radius,selected){
 if(mask.length!==w*h||!Number.isInteger(radius)||radius<0||radius>32||!Number.isInteger(x)||!Number.isInteger(y))return;
 for(let yy=Math.max(0,y-radius);yy<=Math.min(h-1,y+radius);yy++)for(let xx=Math.max(0,x-radius);xx<=Math.min(w-1,x+radius);xx++)if((xx-x)**2+(yy-y)**2<=radius**2)mask[yy*w+xx]=selected?1:0;
}
export function extractForeground(rgba,mask,w,h){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||rgba.length!==w*h*4||mask.length!==w*h)throw Error('前景の寸法が不正');
 let out=new Uint8ClampedArray(rgba.length);
 for(let i=0;i<mask.length;i++)if(mask[i])out.set(rgba.subarray(i*4,i*4+4),i*4);
 return out;
}

// Restore a mask only if the foreground is an exact extraction of this background.
export function restoreForegroundMask(base,front,w,h){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||base.length!==w*h*4||front.length!==base.length)throw Error('前景の寸法が不正');
 const mask=new Uint8Array(w*h);
 for(let i=0;i<mask.length;i++){let j=i*4;if(!front[j+3])continue;for(let k=0;k<4;k++)if(base[j+k]!==front[j+k])throw Error('背景と一致しない前景は再編集できません');mask[i]=1}
 return mask;
}
export function foregroundCoverage(mask){let count=0;for(let v of mask)if(v)count++;return {count,total:mask.length}}

// Conservative connected-color proposal within a bounded region, not semantic segmentation.
export function foregroundProposal(rgba,w,h,x,y,tolerance=45,maxFraction=.25){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||rgba.length!==w*h*4||!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=w||y>=h||!Number.isFinite(tolerance)||tolerance<0||tolerance>150)throw Error('選択条件が不正');
 const mask=new Uint8Array(w*h),seen=new Uint8Array(w*h),start=y*w+x,j=start*4;if(!rgba[j+3])return {mask,count:0,limited:false};
 const seed=[rgba[j],rgba[j+1],rgba[j+2]],queue=[start],limit=Math.max(1,Math.floor(w*h*maxFraction));seen[start]=1;let count=0,limited=false;
 for(let i=0;i<queue.length;i++){let k=queue[i],p=k*4;if(!rgba[p+3]||(rgba[p]-seed[0])**2+(rgba[p+1]-seed[1])**2+(rgba[p+2]-seed[2])**2>tolerance*tolerance)continue;if(count>=limit){limited=true;break}mask[k]=1;count++;let a=k%w,b=Math.floor(k/w);for(let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){let u=a+dx,v=b+dy,n=v*w+u;if(u>=0&&v>=0&&u<w&&v<h&&!seen[n]){seen[n]=1;queue.push(n)}}}
 return {mask,count,limited};
}
