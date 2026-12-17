// A tap must begin and end with one pointer. Once a gesture is disqualified,
// it cannot become a tap again until every finger has left the canvas.
export class PointerTap {
 private pointers=new Set<number>();
 private start?:{x:number;y:number;radius:number};
 down(id:number,x:number,y:number,radius:number){
  this.pointers.add(id);
  this.start=this.pointers.size===1?{x,y,radius}:undefined;
 }
 move(id:number,x:number,y:number){
  const origin=this.start;
  if(!origin||!this.pointers.has(id))return;
  if((x-origin.x)**2+(y-origin.y)**2>origin.radius**2)this.start=undefined;
 }
 up(id:number,x:number,y:number){
  this.move(id,x,y);
  if(!this.pointers.delete(id))return false;
  const tapped=!!this.start;
  this.start=undefined;
  return tapped;
 }
 cancel(id:number){if(this.pointers.delete(id))this.start=undefined}
}
