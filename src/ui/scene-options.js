// The loader and offline player use the same ordered catalogue.
export function sceneOptions(select,entries){
 select.replaceChildren(...Object.values(entries).map(({name,id})=>new Option(name,id)))
}
