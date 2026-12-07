#pragma once
#include "dotgp_reader.h"
#include "cyd_display.h"
/* Scanline renderer: camera centered at foot anchor, clamped to 480x320.
 * Actors are native or nearest-neighbor scaled sprite frames, world top-left coordinates and foot
 * depth, supplied by the caller. No game-state or asset-ID inference. */
#define S3_ACTOR_MAX 64u
typedef struct {uint16_t image,frame;int16_t x,y,depth;uint16_t dw,dh;} s3_actor;
typedef struct {s3_actor a;uint16_t w,h,sx,sy;} s3_actor_prepared;
typedef struct {uint16_t row[320];uint8_t raw[960];s3_actor_prepared actors[S3_ACTOR_MAX];} s3_render_buffer;
static inline int s3_prepare_actors(const s3_package*p,s3_read_at read,void*ctx,const s3_actor*actors,size_t n,s3_render_buffer*b){
 if(n>S3_ACTOR_MAX||(n&&!actors))return 0;
 for(size_t i=0;i<n;i++){
  s3_image im;if(s3_pkg_image(p,read,ctx,actors[i].image,&im)!=1||im.w%im.cols||im.h%im.rows||actors[i].frame>=(uint32_t)im.cols*im.rows)return 0;
  uint16_t fw=im.w/im.cols,fh=im.h/im.rows;
  if(fw>320||fh>320||actors[i].dw>320||actors[i].dh>320)return 0;
  s3_actor_prepared q={actors[i],fw,fh,(uint16_t)((actors[i].frame%im.cols)*fw),(uint16_t)((actors[i].frame/im.cols)*fh)};
  size_t j=i;while(j&&b->actors[j-1].a.depth>q.a.depth){b->actors[j]=b->actors[j-1];j--;}b->actors[j]=q;
 }
 return 1;
}
static inline int s3_actor_row(const s3_package*p,s3_read_at read,void*ctx,s3_render_buffer*b,size_t n,s3_lcd_rect v,uint16_t ox,uint16_t sy){
 for(size_t i=0;i<n;i++){
  const s3_actor_prepared*q=&b->actors[i];int dy=(int)sy-q->a.y;
  uint16_t dw=q->a.dw?q->a.dw:q->w,dh=q->a.dh?q->a.dh:q->h;
  if(dy<0||dy>=dh)continue;
  int left=q->a.x>ox?q->a.x:ox,right=q->a.x+dw;
  if(right>ox+v.w)right=ox+v.w;
  if(left>=right)continue;
  uint16_t srcy=(uint16_t)(q->sy+((2u*(unsigned)dy+1u)*q->h)/(2u*dh));
  if(!s3_pkg_image_span(p,read,ctx,q->a.image,q->sx,srcy,q->w,b->raw,sizeof(b->raw)))return 0;
  for(int x=left;x<right;x++){size_t i=((2u*(unsigned)(x-q->a.x)+1u)*q->w)/(2u*dw),dst=(size_t)(v.x+x-ox);b->row[dst]=s3_blend565(b->row[dst],s3_pkg_u16(b->raw+3*i),b->raw[3*i+2]);}
 }
 return 1;
}
typedef int (*s3_row_sink)(void *ctx,uint16_t y,const uint16_t *pixels,uint16_t count);
static inline uint16_t s3_clamped_origin(int center,int span,int limit){int n=center-span/2;if(n<0)n=0;if(n>limit-span)n=limit-span;return (uint16_t)n;}
static inline int s3_actor_frame(const s3_package*p,s3_read_at read,void*ctx,const s3_start*start,s3_display_mode mode,const s3_actor*actors,size_t n,s3_render_buffer*buf,s3_row_sink sink,void*sink_ctx){
 if(!p||!read||!start||!buf||!sink||start->atlas||(mode!=S3_TOUCH&&mode!=S3_FULL)||start->px>=480||start->py>=320)return 0;
 if(!s3_prepare_actors(p,read,ctx,actors,n,buf))return 0;
 s3_lcd_rect v=s3_display_view(mode);uint16_t ox=s3_clamped_origin(start->px,v.w,480),oy=s3_clamped_origin(start->py,v.h,320);
 for(uint16_t y=0;y<240;y++){
  for(uint16_t x=0;x<320;x++)buf->row[x]=s3_touch_code(mode,x,y)?0x4b0eu:0x2186u;
  if(y>=v.y&&y<v.y+v.h){
   uint16_t sy=(uint16_t)(oy+y-v.y);
   if(!s3_pkg_static_span(p,read,ctx,start->map,0,ox,sy,v.w,buf->raw,sizeof(buf->raw)))return 0;
   for(uint16_t x=0;x<v.w;x++)buf->row[v.x+x]=s3_pkg_u16(buf->raw+2*x);
   if(!s3_actor_row(p,read,ctx,buf,n,v,ox,sy))return 0;
   if(!s3_pkg_static_span(p,read,ctx,start->map,1,ox,sy,v.w,buf->raw,sizeof(buf->raw))||!s3_composite565(buf->row,320,buf->raw,(size_t)v.w*3,v.x))return 0;
  }
  if(!sink(sink_ctx,y,buf->row,320))return 0;
 }
 return 1;
}
static inline int s3_static_frame(const s3_package*p,s3_read_at read,void*ctx,const s3_start*start,s3_display_mode mode,s3_render_buffer*buf,s3_row_sink sink,void*sink_ctx){return s3_actor_frame(p,read,ctx,start,mode,NULL,0,buf,sink,sink_ctx);}
/* LCD wire order is big endian, independently of package LE storage. */
static inline int s3_rgb565_wire(const uint16_t*pixels,uint16_t count,uint8_t*out,size_t cap){if(!pixels||!out||!count||count>320||cap<(size_t)count*2)return 0;for(uint16_t i=0;i<count;i++){out[2*i]=(uint8_t)(pixels[i]>>8);out[2*i+1]=(uint8_t)pixels[i];}return 1;}

/* ACTR initial visual records. Return 1 success, 0 missing (old pack), -1 invalid. */
static inline int16_t s3_actor_i16(const uint8_t*r){uint16_t n=s3_pkg_u16(r);return (int16_t)(n<32768u?(int)n:(int)n-65536);}
static inline int s3_pkg_initial_actors_ex(const s3_package*p,s3_read_at read,void*ctx,uint32_t map,s3_actor*out,size_t cap,size_t*count,uint16_t*omitted,size_t*leader){
 if(!p||!read||!out||!count||!omitted)return -1;
 *count=0;*omitted=0;if(leader)*leader=SIZE_MAX;const uint8_t*d=s3_pkg_find(p,"ACTR");if(!d)return 0;
 uint8_t h[4],r[16];uint32_t mapoff,pos=s3_pkg_u32(d+4),len=s3_pkg_u32(d+8);
 if(len<4||!read(ctx,pos,h,4))return -1;
 uint32_t n=s3_pkg_u32(h),head=4+8*n,expected=0,offset=0,num=0;
 if(n<1||n>64||map>=n||head>len||(len-head)%16||!s3_pkg_map_offset(p,read,ctx,n-1,&mapoff)||s3_pkg_map_offset(p,read,ctx,n,&mapoff))return -1;
 for(uint32_t i=0;i<n;i++){if(!read(ctx,pos+4+8*i,r,8))return -1;uint32_t off=s3_pkg_u32(r),k=s3_pkg_u16(r+4);if(off!=expected||k>S3_ACTOR_MAX||k>(len-head)/16-expected)return -1;expected+=k;if(i==map){offset=off;num=k;*omitted=s3_pkg_u16(r+6);}}
 if(expected!=(len-head)/16||num>cap)return -1;
 for(uint32_t i=0;i<num;i++){if(!read(ctx,pos+head+16*(offset+i),r,16))return -1;s3_actor a={s3_pkg_u16(r),s3_pkg_u16(r+2),s3_actor_i16(r+4),s3_actor_i16(r+6),s3_actor_i16(r+8),s3_pkg_u16(r+10),s3_pkg_u16(r+12)};s3_image im;if(!a.dw||a.dw>48||!a.dh||a.dh>64||r[14]>2||r[15]||s3_pkg_image(p,read,ctx,a.image,&im)!=1||im.w%im.cols||im.h%im.rows||im.w/im.cols>320||im.h/im.rows>320||a.frame>=(uint32_t)im.cols*im.rows)return -1;if(r[14]==0&&leader){if(*leader!=SIZE_MAX)return -1;*leader=i;}out[i]=a;}
 *count=num;return 1;
}

static inline int s3_pkg_initial_actors(const s3_package*p,s3_read_at read,void*ctx,uint32_t map,s3_actor*out,size_t cap,size_t*count,uint16_t*omitted){return s3_pkg_initial_actors_ex(p,read,ctx,map,out,cap,count,omitted,NULL);}
