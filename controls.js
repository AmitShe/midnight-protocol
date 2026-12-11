export function movement(keys,joy){
  return {
    x:(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+(joy?.dx||0),
    z:(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0)+(joy?.dz||0)
  };
}
export function dashDirection(keys,joy,lastDirection){
  const current=movement(keys,joy);
  return Math.hypot(current.x,current.z)>.05?current:lastDirection;
}
