#pragma once
#include <stdint.h>
#include <stddef.h>
#include <string.h>
#define S3_MAP_BYTES 19816
static inline uint32_t s3_hash(const uint8_t *p,size_t n){uint32_t h=2166136261u;while(n--)h=(h^*p++)*16777619u;return h;}
static inline uint16_t s3_u16(const uint8_t*p){return (uint16_t)(p[0]|p[1]<<8);}
static inline uint32_t s3_u32(const uint8_t*p){return (uint32_t)p[0]|((uint32_t)p[1]<<8)|((uint32_t)p[2]<<16)|((uint32_t)p[3]<<24);}
static inline int s3_block(const uint8_t*b,int x,int y){if(x<0||x>=480||y<0||y>=320)return 1;unsigned k=y*480+x;return !!(b[616+(k>>3)]&(1u<<(k&7)));}
static inline int s3_foot(const uint8_t*b,int x,int y){for(int yy=y-2;yy<=y;yy++)for(int xx=x-3;xx<x+3;xx++)if(s3_block(b,xx,yy))return 0;return 1;}
static inline int s3_valid(const uint8_t*b,size_t n){return n==S3_MAP_BYTES&&!memcmp(b,"S3MAP001",8)&&s3_u32(b+12)==s3_hash(b+16,n-16)&&s3_foot(b,s3_u16(b+8),s3_u16(b+10));}
static inline int s3_move(const uint8_t*b,int*x,int*y,int dx,int dy){if(!s3_foot(b,*x,*y)||dx<-1||dx>1||dy<-1||dy>1||(!dx&&!dy))return 0;int steps=0;for(int i=0;i<4;i++){if(!s3_foot(b,*x+dx,*y+dy))break;*x+=dx;*y+=dy;steps++;}return steps;}
