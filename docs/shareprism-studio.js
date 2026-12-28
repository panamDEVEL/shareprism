function compress(input) {
  const size=input.length, output=[120,1];
  let pending=0, used=0;
  function bits(n,width){
    pending|=(n & ((1<<width)-1))<<used;
    used+=width;
    while(used>=8){output.push(pending&255);pending>>>=8;used-=8}
  }

  // Frequencies to canonical prefix codes. If the deepest leaf exceeds
  // the format limit, flatten the distribution and retry.
  function alphabet(freq,limit){
    const symbols=[];
    freq.forEach((f,i)=>{if(f)symbols.push(i)});
    if(symbols.length<2)symbols.push(symbols[0]===0?1:0);
    const lengths=Array(Math.max(...symbols)+1).fill(0);
    for(let scale=1;;scale*=2){
      lengths.fill(0);
      const queue=symbols.map(i=>({weight:Math.ceil((freq[i]||1)/scale),leaves:[i]}));
      queue.sort((a,b)=>a.weight-b.weight);
      while(queue.length>1){
        const a=queue.shift(), b=queue.shift();
        const weight=a.weight+b.weight, leaves=a.leaves.concat(b.leaves);
        for(const leaf of leaves)lengths[leaf]++;
        let pos=0;
        while(pos<queue.length && queue[pos].weight<=weight)pos++;
        queue.splice(pos,0,{weight,leaves});
      }
      if(Math.max(...lengths)<=limit)break;
    }
    const reversed=[];
    let next=0;
    for(let width=1;width<=limit;width++){
      next*=2;
      for(let i=0;i<lengths.length;i++)if(lengths[i]===width){
        let n=next++,v=0;
        for(let j=0;j<width;j++){v=v*2+(n&1);n>>>=1}
        reversed[i]=v;
      }
    }
    return {lengths,write:i=>bits(reversed[i],lengths[i])};
  }

  // Hash chains refer to the last 32 KiB. Bound the effort for long runs.
  const head=new Int32Array(65536).fill(-1), chain=new Int32Array(32768);
  function key(i){return ((input[i]*251+input[i+1])*251+input[i+2])&65535}
  function remember(i){
    if(i+2>=size)return;
    const slot=key(i);
    chain[i&32767]=head[slot];head[slot]=i;
  }
  function match(i){
    const cap=Math.min(258,size-i);
    let len=1,dist=0;
    if(cap>=3){
      let j=head[key(i)],budget=256;
      while(j>=0 && i-j<=32768 && budget--){
        if(input[j+len]===input[i+len]){
          let k=0;
          while(k<cap && input[j+k]===input[i+k])k++;
          if(k>len && (k>3 || (k===3 && i-j<=4096))){
            dist=i-j;len=k;
            if(k===cap)break;
          }
        }
        j=chain[j&32767];
      }
    }
    return {len,dist};
  }
  function group(n,shift){
    const extra=Math.max(0,31-Math.clz32(n)-shift);
    return (extra<<shift)+(n>>>extra);
  }
  const freq=Array(286).fill(0),backs=Array(30).fill(0),tokens=[];
  for(let i=0;i<size;){
    const {len,dist}=match(i);
    remember(i);
    if(!dist || (len<64 && match(i+1).len>len)){
      const n=input[i++];tokens.push(n);freq[n]++;
    }else{
      const sym=len===258?285:257+group(len-3,2), back=group(dist-1,1);
      freq[sym]++;backs[back]++;
      tokens.push(sym,len-3,back,dist-1);
      for(let end=i+len;++i<end;)remember(i);
    }
  }
  freq[256]=1;
  const lit=alphabet(freq,15),dst=alphabet(backs,15);
  const lengths=lit.lengths.concat(dst.lengths);
  const runs=[], counts=Array(19).fill(0);
  function run(symbol,extra=0,width=0){
    counts[symbol]++;
    runs.push([symbol,extra,width]);
  }
  for(let i=0;i<lengths.length;){
    const v=lengths[i];
    let n=1;
    while(lengths[i+n]===v)n++;
    i+=n;
    if(v){run(v);n--}
    while(n>=3){
      const k=Math.min(n,v?6:138);
      if(v)run(16,k-3,2);
      else if(k<11)run(17,k-3,3);
      else run(18,k-11,7);
      n-=k;
    }
    while(n-->0)run(v);
  }
  const header=alphabet(counts,7);
  const order=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
  while(order.length>4 && !header.lengths[order[order.length-1]])order.pop();
  bits(5,3);
  bits(lit.lengths.length-257,5);
  bits(dst.lengths.length-1,5);
  bits(order.length-4,4);
  for(const s of order)bits(header.lengths[s]||0,3);
  for(const [s,n,width] of runs){header.write(s);bits(n,width)}
  for(let i=0;i<tokens.length;){
    const s=tokens[i++];lit.write(s);
    if(s<256)continue;
    const length=tokens[i++],back=tokens[i++];
    if(s<285)bits(length,Math.max(0,((s-257)>>2)-1));
    dst.write(back);
    bits(tokens[i++],Math.max(0,(back>>1)-1));
  }
  lit.write(256);
  if(used)output.push(pending);
  let a=1,b=0;
  for(const x of input){a=(a+x)%65521;b=(b+a)%65521}
  output.push(b>>>8,b&255,a>>>8,a&255);
  return Uint8Array.from(output);
}
const assets={"cards":{"wa":"<a class=\"m-item m-wa\" target=\"_blank\" rel=\"noopener noreferrer nofollow external\"><i class=\"glyph\" aria-hidden=\"true\"><svg data-symbol=\"wa\" width=\"16\" height=\"16\" preserveAspectRatio=\"xMidYMid meet\" viewBox=\"0 0 24 24\" fill=\"#25D366\"><circle cx=\"12\" cy=\"12\" r=\"10.9\" fill=\"#fff\"/><polygon points=\"4,15 1.6,22.4 10,20.2\" fill=\"#fff\"/><path d=\"M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z\"/></svg></i> WhatsApp</a>","rd":"<a class=\"m-item m-rd\" target=\"_blank\" rel=\"noopener noreferrer nofollow external\"><i class=\"glyph\" aria-hidden=\"true\"><svg data-symbol=\"rd\" width=\"16\" height=\"16\" preserveAspectRatio=\"xMidYMid meet\" viewBox=\"0 0 24 24\" fill=\"#FF4500\"><circle cx=\"12\" cy=\"12\" r=\"11\" fill=\"#fff\"/><path d=\"M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z\"/></svg></i> Reddit</a>","tg":"<a class=\"m-item m-tg\" target=\"_blank\" rel=\"noopener noreferrer nofollow external\"><i class=\"glyph\" aria-hidden=\"true\"><svg data-symbol=\"tg\" width=\"16\" height=\"16\" preserveAspectRatio=\"xMidYMid meet\" viewBox=\"0 0 24 24\" fill=\"#26A5E4\"><circle cx=\"12\" cy=\"12\" r=\"11\" fill=\"#fff\"/><path d=\"M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z\"/></svg></i> Telegram</a>","x":"<a class=\"m-item m-x\" target=\"_blank\" rel=\"noopener noreferrer nofollow external\"><i class=\"glyph\" aria-hidden=\"true\"><svg data-symbol=\"x\" width=\"16\" height=\"16\" preserveAspectRatio=\"xMidYMid meet\" viewBox=\"0 0 24 24\" fill=\"#FFFFFF\"><path d=\"M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z\"/></svg></i> X / Twitter</a>","fb":"<a class=\"m-item m-fb\" target=\"_blank\" rel=\"noopener noreferrer nofollow external\"><i class=\"glyph\" aria-hidden=\"true\"><svg data-symbol=\"fb\" width=\"16\" height=\"16\" preserveAspectRatio=\"xMidYMid meet\" viewBox=\"0 0 24 24\" fill=\"#0866FF\"><circle cx=\"12\" cy=\"12\" r=\"11.9\" fill=\"#fff\"/><path d=\"M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z\"/></svg></i> Facebook</a>","pin":"<a class=\"m-item m-pin\" target=\"_blank\" rel=\"noopener noreferrer nofollow external\"><i class=\"glyph\" aria-hidden=\"true\"><svg data-symbol=\"pin\" width=\"16\" height=\"16\" preserveAspectRatio=\"xMidYMid meet\" viewBox=\"0 0 24 24\" fill=\"#E60023\"><circle cx=\"12\" cy=\"12\" r=\"11.9\" fill=\"#fff\"/><path d=\"M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.162-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.168-2.911 1.024 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.992-.285 1.193.6 2.165 1.775 2.165 2.128 0 3.768-2.245 3.768-5.487 0-2.861-2.063-4.869-5.008-4.869-3.41 0-5.409 2.562-5.409 5.199 0 1.033.394 2.143.889 2.741.099.12.112.225.085.345-.09.375-.293 1.199-.334 1.363-.053.225-.172.271-.401.165-1.495-.69-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.55.535 6.607 0 11.985-5.365 11.985-11.987C23.97 5.39 18.592.026 11.985.026L12.017 0z\"/></svg></i> Pinterest</a>","li":"<a class=\"m-item m-li\" target=\"_blank\" rel=\"noopener noreferrer nofollow external\"><i class=\"glyph\" aria-hidden=\"true\"><svg data-symbol=\"li\" width=\"16\" height=\"16\" preserveAspectRatio=\"xMidYMid meet\" viewBox=\"0 0 24 24\" fill=\"#0A66C2\"><rect width=\"24\" height=\"24\" rx=\"2\" fill=\"#fff\"/><path d=\"M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z\"/></svg></i> LinkedIn</a>","bs":"<a class=\"m-item m-bs\" target=\"_blank\" rel=\"noopener noreferrer nofollow external\"><i class=\"glyph\" aria-hidden=\"true\"><svg data-symbol=\"bs\" width=\"16\" height=\"16\" preserveAspectRatio=\"xMidYMid meet\" viewBox=\"0 0 24 24\" fill=\"#0560FF\"><path d=\"M5.202 2.857C7.954 4.922 10.913 9.11 12 11.358c1.087-2.247 4.046-6.436 6.798-8.501C20.783 1.366 24 .213 24 3.883c0 .732-.42 6.156-.667 7.037-.856 3.061-3.978 3.842-6.755 3.37 4.854.826 6.089 3.562 3.422 6.299-5.065 5.196-7.28-1.304-7.847-2.97-.104-.305-.152-.448-.153-.327 0-.121-.05.022-.153.327-.568 1.666-2.782 8.166-7.847 2.97-2.667-2.737-1.432-5.473 3.422-6.3-2.777.473-5.899-.308-6.755-3.369C.42 10.04 0 4.615 0 3.883c0-3.67 3.217-2.517 5.202-1.026\"/></svg></i> Bluesky</a>","ma":"<a class=\"m-item m-ma\" target=\"_blank\" rel=\"noopener noreferrer nofollow external\"><i class=\"glyph\" aria-hidden=\"true\"><svg data-symbol=\"ma\" width=\"16\" height=\"16\" preserveAspectRatio=\"xMidYMid meet\" viewBox=\"0 0 24 24\" fill=\"#6364FF\"><rect x=\"4\" y=\"3\" width=\"16\" height=\"12.5\" rx=\"2\" fill=\"#fff\"/><path d=\"M23.268 5.313c-.35-2.578-2.617-4.61-5.304-5.004C17.51.242 15.792 0 11.813 0h-.03c-3.98 0-4.835.242-5.288.309C3.882.692 1.496 2.518.917 5.127.64 6.412.61 7.837.661 9.143c.074 1.874.088 3.745.26 5.611.118 1.24.325 2.47.62 3.68.55 2.237 2.777 4.098 4.96 4.857 2.336.792 4.849.923 7.256.38.265-.061.527-.132.786-.213.585-.184 1.27-.39 1.774-.753a.057.057 0 0 0 .023-.043v-1.809a.052.052 0 0 0-.02-.041.053.053 0 0 0-.046-.01 20.282 20.282 0 0 1-4.709.545c-2.73 0-3.463-1.284-3.674-1.818a5.593 5.593 0 0 1-.319-1.433.053.053 0 0 1 .066-.054c1.517.363 3.072.546 4.632.546.376 0 .75 0 1.125-.01 1.57-.044 3.224-.124 4.768-.422.038-.008.077-.015.11-.024 2.435-.464 4.753-1.92 4.989-5.604.008-.145.03-1.52.03-1.67.002-.512.167-3.63-.024-5.545zm-3.748 9.195h-2.561V8.29c0-1.309-.55-1.976-1.67-1.976-1.23 0-1.846.79-1.846 2.35v3.403h-2.546V8.663c0-1.56-.617-2.35-1.848-2.35-1.112 0-1.668.668-1.67 1.977v6.218H4.822V8.102c0-1.31.337-2.35 1.011-3.12.696-.77 1.608-1.164 2.74-1.164 1.311 0 2.302.5 2.962 1.498l.638 1.06.638-1.06c.66-.999 1.65-1.498 2.96-1.498 1.13 0 2.043.395 2.74 1.164.675.77 1.012 1.81 1.012 3.12z\"/></svg></i> Mastodon</a>","th":"<a class=\"m-item m-th\" target=\"_blank\" rel=\"noopener noreferrer nofollow external\"><i class=\"glyph\" aria-hidden=\"true\"><svg data-symbol=\"th\" width=\"16\" height=\"16\" preserveAspectRatio=\"xMidYMid meet\" viewBox=\"0 0 24 24\" fill=\"#FFFFFF\"><path d=\"M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z\"/></svg></i> Threads</a>","slack":"<a class=\"m-item m-slack\" target=\"_blank\" rel=\"noopener noreferrer nofollow external\" href=\"https://app.slack.com/client/\" aria-label=\"Slack\"><i class=\"glyph\" aria-hidden=\"true\"><svg data-symbol=\"slack\" width=\"16\" height=\"16\" preserveAspectRatio=\"xMidYMid meet\" viewBox=\"0 0 24 24\"><path fill=\"#E01E5A\" d=\"M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52z\"/><path fill=\"#E01E5A\" d=\"M6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z\"/><path fill=\"#36C5F0\" d=\"M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834z\"/><path fill=\"#36C5F0\" d=\"M8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z\"/><path fill=\"#2EB67D\" d=\"M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834z\"/><path fill=\"#2EB67D\" d=\"M17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z\"/><path fill=\"#ECB22E\" d=\"M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52z\"/><path fill=\"#ECB22E\" d=\"M15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z\"/></svg></i> <span>Slack</span></a>","native":"<button class=\"m-item m-native\" type=\"button\" hidden><i class=\"glyph\" aria-hidden=\"true\"><svg width=\"16\" height=\"16\" preserveAspectRatio=\"xMidYMid meet\" viewBox=\"0 0 18 18\" fill=\"currentColor\" aria-hidden=\"true\"><circle cx=\"3\" cy=\"9\" r=\"1.7\"/><circle cx=\"9\" cy=\"9\" r=\"1.7\"/><circle cx=\"15\" cy=\"9\" r=\"1.7\"/></svg></i> More options</button>","copy":"<button class=\"m-item m-cp\" type=\"button\" aria-live=\"polite\"><i class=\"glyph\" aria-hidden=\"true\"><svg viewBox=\"0 0 20 20\" fill=\"currentColor\"><path d=\"M1.5 17Q2 6.5 11 6V2l7.5 7-7.5 7v-4.5q-5-.2-9.5 5.5Z\"/></svg></i><span></span></button>"},"before":"<style>:host { all:initial; color-scheme:only light; display:block; min-inline-size:0; }\n*,*::before { box-sizing:border-box }\nbutton,a { font:inherit; color:inherit; cursor:pointer; padding:0; border:0; background:none; text-decoration:none; text-align:start; }\n[hidden],[data-icon]:empty,.sub-txt:empty { display:none!important }\n[data-launcher],dialog { font:700 14px/1.26 Arial,sans-serif; overflow-wrap:anywhere; }\n[data-launcher] { display:flex; padding:clamp(14px,4vw,30px) min(10px,3%); }\n#openShare {\n  position:relative; isolation:isolate; display:flex; align-items:center; gap:12px;\n  inline-size:100%; min-height:75px; font:normal 13.3333px Arial,sans-serif;\n  padding:10px 20px; border-radius:var(--corner); overflow:hidden;\n  color:var(--ink); background:transparent; box-shadow:var(--shadow,none); -webkit-tap-highlight-color:transparent;\n}\n.glow-track { position:absolute; z-index:-2; inset:0; container-type:size }\n.btn-glow {\n  position:absolute; left:50%; top:50%; translate:-50% -50%;\n  width:200%; aspect-ratio:1; width:150cqmax;\n  background:conic-gradient(var(--accent),var(--second),var(--accent));\n  animation:rotateShare 4s linear infinite;\n}\n@keyframes rotateShare { to { transform:rotate(360deg) } }\n#openShare::before { content:\"\"; position:absolute; z-index:-1; inset:3px; border-radius:max(0px,calc(var(--corner) - 3px)); background:var(--fill) }\n#openShare[data-style=line] { background:var(--outline) }\n[data-style=solid] .btn-glow,[data-style=line] .btn-glow { display:none }\n[data-style=solid]::before { inset:0!important; border-radius:inherit!important }\n[data-style=line]::before { inset:2px!important; border-radius:max(0px,calc(var(--corner) - 2px))!important }\n[data-icon] { flex:none; font-size:28px }\n[data-size=small] [data-icon] { font-size:21px }\n.button-text { min-width:0; display:flex; flex-direction:column }\n[data-icon] img { display:block; width:1em; height:1em; object-fit:contain }\n.main-txt,.sub-txt { white-space:pre-wrap }\n.main-txt { font-size:16px; font-weight:900; line-height:1.1 }\n.sub-txt { color:var(--accent); font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; margin-top:4px }\n#openShare[data-size=large] { min-height:88px }\n[data-size=large] .main-txt { font-size:19px }\n#openShare[data-size=small] { padding:8px 14px; min-height:46px }\n[data-size=small] .main-txt { font-size:14px }\n@media(max-width:380px){\n  #openShare[data-size=normal] { min-height:65px }\n  .main-txt { font-size:14px }\n  .sub-txt { font-size:9px }\n}\n#openShare[data-hover]{transition:transform .18s ease,box-shadow .18s ease}\n:is([data-hover=scale],[data-hover=lift]):is(:hover,:focus-visible){transform:scale(1.025)}\n#openShare:is([data-hover=shadow],[data-hover=lift]):is(:hover,:focus-visible){box-shadow:0 12px 30px #0006, var(--shadow,0 0 transparent)}\n#openShare[data-hover=glow] .btn-glow{display:block;opacity:0;animation-play-state:paused}\n#openShare[data-hover=glow]:is(:hover,:focus-visible){background:transparent;box-shadow:0 0 15px var(--second)}\n#openShare[data-hover=glow]:is(:hover,:focus-visible) .btn-glow{opacity:1;animation-play-state:running}\n#openShare[data-hover=glow]:is(:hover,:focus-visible)::before{inset:3px!important;border-radius:max(0px,calc(var(--corner) - 3px))!important}\n@media(prefers-reduced-motion:reduce){#openShare[data-hover]{transition:none;transform:none}}\n@media(prefers-reduced-motion:reduce){.btn-glow{animation:none}}\ndialog {\n  --stripe:#bbb; --focus:#87beff; --limit:500px; --room:clamp(10px,2.7vw,20px);\n  background:none; color:var(--ink); border:none; padding:0; margin:auto;\n  position:fixed; inset:0; inline-size:100%; block-size:100%; max-width:none; max-height:none;\n}\ndialog[open] { display:grid; grid-template: minmax(0,1fr) / minmax(0,1fr); place-items:center; padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left)); }\ndialog::backdrop { background:rgb(10 10 12/.87); backdrop-filter:blur(5px) }\ndialog.demo { z-index:1 }\ndialog[data-theme=light] { --focus:#1644bf }\n.modal-glass {\n  background:var(--surface); width:min(100%,var(--limit)); min-width:0; max-height:100%;\n  display:flex; flex-direction:column; box-shadow:var(--drop);\n  border:var(--stroke) solid var(--line); border-radius:21px; padding:0 var(--room) var(--room);\n  overflow:auto; overscroll-behavior:contain; scrollbar-width:thin;\n}\n\nheader { display:grid; grid-template-columns:1fr minmax(0,6fr) 1fr; align-items:center; min-height:52px; flex:none }\nh2 { text-align:center; font:800 14px/1.3 Arial,sans-serif; letter-spacing:.12em; grid-column:2; margin:9px 0 }\n.close-mod { grid-column:3; justify-self:end; text-align:center; width:40px; height:40px; margin-right:-9px; font-size:28px; color:inherit; opacity:.72; border-radius:12px }\n[data-destinations] { display:grid; --gap:8px; gap:var(--gap);\n  grid-template-columns:repeat(var(--columns,1),minmax(0,1fr));\n  overflow-y:auto; overscroll-behavior:contain; scrollbar-width:thin; min-height:44px; }\n[data-destinations]:has(> .stack > :nth-child(2)) { row-gap:calc(2 * var(--gap)) }\n.stack { display:flex; flex-direction:column; gap:var(--gap); min-width:0 }\n.m-item { min-width:0; min-height:clamp(44px,7vh,50px); padding:9px 10px; border-radius:10px;\n  color:var(--tile-ink); background:var(--tile); border-inline-start:4px solid var(--stripe);\n  display:flex; gap:7px; align-items:center; font-size:14px; }\n[data-single] > .stack:nth-last-child(1 of :not([hidden])):has(> .m-item:only-child) { grid-column:1/-1 }\n[data-single] > .m-item:nth-last-child(1 of :not([hidden])) { grid-column:1/-1; justify-content:center }\n.glyph { display:inline-grid; place-items:center; flex:none; width:var(--glyph-size,16px); height:var(--glyph-size,16px); overflow:hidden; line-height:0; vertical-align:middle }\n.glyph>* { color-scheme:only light; display:block; width:100%; height:100%; object-fit:contain; object-position:center }\n.m-item:hover { background:color-mix(in srgb,var(--tile),var(--tile-ink) 8%) }\n.close-mod:hover { opacity:1 }\n.m-cp { --stripe:#eba720 }\ndialog :is(.m-x,.m-th) { --stripe:var(--tile-ink) }\n:is(.m-x,.m-th) svg { fill:var(--tile-ink) }\n[data-tight] .m-item { justify-content:center; padding:0; gap:0; font-size:0; border-width:0; position:relative }\n[data-tight] .m-cp[data-copied] .glyph { display:none }\n[data-tight] .m-cp[data-copied]::after { content:\"✓\";font-size:20px }\n[data-mono] .m-item { border-color:var(--mono) }\n[data-mono] .glyph { color:var(--mono) }\n[data-mono] .glyph svg[data-symbol],[data-mono] .m-slack path { fill:var(--mono) }\n[data-mono] .glyph svg[data-symbol] :is(circle,rect,polygon)[fill] { display:none }\n[data-mono=black] .glyph img { filter:brightness(0) }\n[data-mono=white] .glyph img { filter:brightness(0) invert(1) }\n[data-plate] .glyph { background:var(--tile-ink);box-shadow:0 0 0 2px var(--tile-ink);border-radius:3px }\n[data-gray] .glyph { filter:grayscale(1) }\n[data-gray] .m-item { border-color:var(--tile-ink) }\n:focus-visible { outline:3px solid var(--focus,#458eff); outline-offset:-3px }\n@media(max-height:560px){\n  dialog { --room:12px }\n  header { min-height:44px }\n  [data-destinations] { --gap:6px }\n}\n@media(max-height:265px) {\n  [data-destinations] { overflow:visible; flex:none }\n  header { position:sticky; top:0; background:var(--surface); z-index:1 }\n}\n.m-wa{--stripe:#25D366}\n.m-rd{--stripe:#FF4500}\n.m-tg{--stripe:#26A5E4}\n.m-x{--stripe:#000000}\n.m-fb{--stripe:#0866FF}\n.m-pin{--stripe:#E60023}\n.m-li{--stripe:#0A66C2}\n.m-bs{--stripe:#0560FF}\n.m-ma{--stripe:#6364FF}\n.m-th{--stripe:#000000}\n.m-slack{--stripe:#21b9dc}\n</style><div data-launcher>\n  <button id=\"openShare\" type=\"button\" aria-controls=\"shareModal\" aria-haspopup=\"dialog\">\n    <span class=\"glow-track\" aria-hidden=\"true\"><span class=\"btn-glow\"></span></span>\n    <span data-icon aria-hidden=\"true\"></span>\n    <span class=\"button-text\">\n      <span class=\"main-txt\"></span>\n      <span class=\"sub-txt\"></span>\n    </span>\n  </button>\n</div>\n<dialog id=\"shareModal\" aria-labelledby=\"share-title\">\n  <section class=\"modal-glass\">\n    <header>\n      <h2 class=\"modal-title\" id=\"share-title\"></h2>\n      <button type=\"button\" class=\"close-mod\" aria-label=\"Close\">×</button>\n    </header>\n    <div data-destinations>","after":"</div>\n  </section>\n</dialog>\n","css":":host{all:initial;color-scheme:only light;display:block;min-inline-size:0}*,*:before{box-sizing:border-box}button,a{font:inherit;color:inherit;cursor:pointer;padding:0;border:0;background:none;text-decoration:none;text-align:start}[hidden],[data-icon]:empty,.sub-txt:empty{display:none!important}[data-launcher],dialog{font:700 14px/1.26 Arial,sans-serif;overflow-wrap:anywhere}[data-launcher]{display:flex;padding:clamp(14px,4vw,30px) min(10px,3%)}#openShare{position:relative;isolation:isolate;display:flex;align-items:center;gap:12px;inline-size:100%;min-height:75px;font: 13.3333px Arial,sans-serif;padding:10px 20px;border-radius:var(--corner);overflow:hidden;color:var(--ink);background:transparent;box-shadow:var(--shadow,none);-webkit-tap-highlight-color:transparent}.glow-track{position:absolute;z-index:-2;inset:0;container-type:size}.btn-glow{position:absolute;left:50%;top:50%;translate:-50% -50%;width:200%;aspect-ratio:1;width:150cqmax;background:conic-gradient(var(--accent),var(--second),var(--accent));animation:rotateShare 4s linear infinite}@keyframes rotateShare{to{transform:rotate(360deg)}}#openShare:before{content:\"\";position:absolute;z-index:-1;inset:3px;border-radius:max(0px,calc(var(--corner) - 3px));background:var(--fill)}#openShare[data-style=line]{background:var(--outline)}[data-style=solid] .btn-glow,[data-style=line] .btn-glow{display:none}[data-style=solid]:before{inset:0!important;border-radius:inherit!important}[data-style=line]:before{inset:2px!important;border-radius:max(0px,calc(var(--corner) - 2px))!important}[data-icon]{flex:none;font-size:28px}[data-size=small] [data-icon]{font-size:21px}.button-text{min-width:0;display:flex;flex-direction:column}[data-icon] img{display:block;width:1em;height:1em;object-fit:contain}.main-txt,.sub-txt{white-space:pre-wrap}.main-txt{font-size:16px;font-weight:900;line-height:1.1}.sub-txt{color:var(--accent);font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;margin-top:4px}#openShare[data-size=large]{min-height:88px}[data-size=large] .main-txt{font-size:19px}#openShare[data-size=small]{padding:8px 14px;min-height:46px}[data-size=small] .main-txt{font-size:14px}@media(max-width:380px){#openShare[data-size=normal]{min-height:65px}.main-txt{font-size:14px}.sub-txt{font-size:9px}}#openShare[data-hover]{transition:transform .18s ease,box-shadow .18s ease}:is([data-hover=scale],[data-hover=lift]):is(:hover,:focus-visible){transform:scale(1.025)}#openShare:is([data-hover=shadow],[data-hover=lift]):is(:hover,:focus-visible){box-shadow:0 12px 30px #0006,var(--shadow,0 0 transparent)}#openShare[data-hover=glow] .btn-glow{display:block;opacity:0;animation-play-state:paused}#openShare[data-hover=glow]:is(:hover,:focus-visible){background:transparent;box-shadow:0 0 15px var(--second)}#openShare[data-hover=glow]:is(:hover,:focus-visible) .btn-glow{opacity:1;animation-play-state:running}#openShare[data-hover=glow]:is(:hover,:focus-visible):before{inset:3px!important;border-radius:max(0px,calc(var(--corner) - 3px))!important}@media(prefers-reduced-motion:reduce){#openShare[data-hover]{transition:none;transform:none}}@media(prefers-reduced-motion:reduce){.btn-glow{animation:none}}dialog{--stripe:#bbb;--focus:#87beff;--limit:500px;--room:clamp(10px,2.7vw,20px);background:none;color:var(--ink);border:none;padding:0;margin:auto;position:fixed;inset:0;inline-size:100%;block-size:100%;max-width:none;max-height:none}dialog[open]{display:grid;grid-template:minmax(0,1fr) / minmax(0,1fr);place-items:center;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))}dialog::backdrop{background:#0a0a0cde;backdrop-filter:blur(5px)}dialog.demo{z-index:1}dialog[data-theme=light]{--focus:#1644bf }.modal-glass{background:var(--surface);width:min(100%,var(--limit));min-width:0;max-height:100%;display:flex;flex-direction:column;box-shadow:var(--drop);border:var(--stroke) solid var(--line);border-radius:21px;padding:0 var(--room) var(--room);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}header{display:grid;grid-template-columns:1fr minmax(0,6fr) 1fr;align-items:center;min-height:52px;flex:none}h2{text-align:center;font:800 14px/1.3 Arial,sans-serif;letter-spacing:.12em;grid-column:2;margin:9px 0}.close-mod{grid-column:3;justify-self:end;text-align:center;width:40px;height:40px;margin-right:-9px;font-size:28px;color:inherit;opacity:.72;border-radius:12px}[data-destinations]{display:grid;--gap:8px;gap:var(--gap);grid-template-columns:repeat(var(--columns,1),minmax(0,1fr));overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;min-height:44px}[data-destinations]:has(>.stack>:nth-child(2)){row-gap:calc(2 * var(--gap))}.stack{display:flex;flex-direction:column;gap:var(--gap);min-width:0}.m-item{min-width:0;min-height:clamp(44px,7vh,50px);padding:9px 10px;border-radius:10px;color:var(--tile-ink);background:var(--tile);border-inline-start:4px solid var(--stripe);display:flex;gap:7px;align-items:center;font-size:14px}[data-single]>.stack:nth-last-child(1 of:not([hidden])):has(>.m-item:only-child){grid-column:1/-1}[data-single]>.m-item:nth-last-child(1 of:not([hidden])){grid-column:1/-1;justify-content:center}.glyph{display:inline-grid;place-items:center;flex:none;width:var(--glyph-size,16px);height:var(--glyph-size,16px);overflow:hidden;line-height:0;vertical-align:middle}.glyph>*{color-scheme:only light;display:block;width:100%;height:100%;object-fit:contain;object-position:center}.m-item:hover{background:color-mix(in srgb,var(--tile),var(--tile-ink) 8%)}.close-mod:hover{opacity:1}.m-cp{--stripe:#eba720 }dialog :is(.m-x,.m-th){--stripe:var(--tile-ink) }:is(.m-x,.m-th) svg{fill:var(--tile-ink)}[data-tight] .m-item{justify-content:center;padding:0;gap:0;font-size:0;border-width:0;position:relative}[data-tight] .m-cp[data-copied] .glyph{display:none}[data-tight] .m-cp[data-copied]:after{content:\"\\2713\";font-size:20px}[data-mono] .m-item{border-color:var(--mono)}[data-mono] .glyph{color:var(--mono)}[data-mono] .glyph svg[data-symbol],[data-mono] .m-slack path{fill:var(--mono)}[data-mono] .glyph svg[data-symbol] :is(circle,rect,polygon)[fill]{display:none}[data-mono=black] .glyph img{filter:brightness(0)}[data-mono=white] .glyph img{filter:brightness(0) invert(1)}[data-plate] .glyph{background:var(--tile-ink);box-shadow:0 0 0 2px var(--tile-ink);border-radius:3px}[data-gray] .glyph{filter:grayscale(1)}[data-gray] .m-item{border-color:var(--tile-ink)}:focus-visible{outline:3px solid var(--focus,#458eff);outline-offset:-3px}@media(max-height:560px){dialog{--room:12px }header{min-height:44px}[data-destinations]{--gap:6px }}@media(max-height:265px){[data-destinations]{overflow:visible;flex:none}header{position:sticky;top:0;background:var(--surface);z-index:1}}.m-wa{--stripe:#25D366}.m-rd{--stripe:#FF4500}.m-tg{--stripe:#26A5E4}.m-x{--stripe:#000000}.m-fb{--stripe:#0866FF}.m-pin{--stripe:#E60023}.m-li{--stripe:#0A66C2}.m-bs{--stripe:#0560FF}.m-ma{--stripe:#6364FF}.m-th{--stripe:#000000}.m-slack{--stripe:#21b9dc}","obfuscated":"function run(t, e, n) {\n  \"use strict\";\n  function o(t, e, n) {\n    return t.replace(/\\{(url|title)\\}/g, (t, o) => {\n      const s = o === \"url\" ? e : n;\n      return encodeURIComponent(s.toWellFormed ? s.toWellFormed() : s);\n    });\n  }\n  function s(t, e) {\n    const n = t.createElement(\"img\");\n    n.alt = \"\";\n    n.width = n.height = 16;\n    n.src = \"data:image/svg+xml;charset=utf-8,\" + encodeURIComponent(e.svg.replace(/\\bcurrentColor\\b/gi, e.color));\n    return n;\n  }\n  function i(t, e) {\n    if (!e) return t;\n    const n = t.indexOf(\"#\");\n    const o = n < 0 || e & 4 ? \"\" : t.slice(n);\n    const s = n < 0 ? t : t.slice(0, n);\n    const i = s.indexOf(\"?\");\n    if (i < 0 || !(e & 11)) return s + o;\n    const r = e & 8 ? [] : s.slice(i + 1).split(\"&\").filter(t => {\n      const n = new URLSearchParams(t).keys().next().value || \"\";\n      if (e & 1 && /^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)) return false;\n      return !(e & 2) || !/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n);\n    });\n    return s.slice(0, i) + (r.length ? \"?\" + r.join(\"&\") : \"\") + o;\n  }\n  function r(t, e) {\n    const n = t.createElement(\"img\");\n    n.alt = \"\";\n    n.src = e.buttonImage.startsWith(\"data:image/png;base64,\") ? e.buttonImage : \"data:image/svg+xml;charset=utf-8,\" + encodeURIComponent(e.buttonImage.replace(/\\bcurrentColor\\b/gi, e.ink));\n    return n;\n  }\n  function a(t, e) {\n    const n = t.querySelector(\"[data-icon]\");\n    if (e.icon === \"custom\") n.replaceChildren(r(t.ownerDocument, e)); else n.textContent = e.icon;\n    t.parentElement.style.justifyContent = e.align;\n    t.dataset.style = e.style;\n    t.dataset.size = e.size;\n    t.style.maxWidth = e.width + \"px\";\n    t.style.setProperty(\"--corner\", e.radius + \"px\");\n    t.style.setProperty(\"--accent\", e.accent);\n    t.style.setProperty(\"--second\", e.second);\n    t.style.setProperty(\"--outline\", e.outline);\n    t.style.setProperty(\"--ink\", e.ink);\n    t.style.setProperty(\"--fill\", e.fill);\n    const o = {\n      none: \"none\",\n      soft: \"0 3px 9px #0003\",\n      medium: \"0 8px 24px #0005\",\n      strong: \"0 15px 40px #0008\"\n    };\n    if (e.hover !== \"none\") t.dataset.hover = e.hover; else delete t.dataset.hover;\n    if (e.buttonShadow !== \"none\") t.style.setProperty(\"--shadow\", o[e.buttonShadow]); else t.style.removeProperty(\"--shadow\");\n    t.querySelector(\".btn-glow\").style.animation = !e.animate && e.hover !== \"glow\" ? \"none\" : \"\";\n  }\n  function l(t, e, n, o) {\n    t.dataset.theme = o;\n    delete e.dataset.mono;\n    delete e.dataset.gray;\n    delete e.dataset.plate;\n    e.style.removeProperty(\"--mono\");\n    const s = {\n      none: \"none\",\n      soft: \"0 3px 9px #0003\",\n      medium: \"0 8px 24px #0005\",\n      strong: \"0 15px 40px #0008\"\n    };\n    const i = t => {\n      const e = t.slice(1).match(/../g).reduce((t, e, n) => {\n        const o = parseInt(e, 16) / 255;\n        return t + [ .2126, .7152, .0722 ][n] * (o <= .04045 ? o / 12.92 : ((o + .055) / 1.055) ** 2.4);\n      }, 0);\n      return e > .179 ? \"#000\" : \"#fff\";\n    };\n    for (const e of [ \"surface\", \"tile\", \"line\" ]) t.style.setProperty(\"--\" + e, n[e]);\n    t.style.setProperty(\"--ink\", i(n.surface));\n    t.style.setProperty(\"--tile-ink\", i(n.tile));\n    t.style.setProperty(\"--stroke\", n.stroke + \"px\");\n    t.style.setProperty(\"--drop\", s[n.modalShadow]);\n    const r = {\n      mono: i(n.tile),\n      white: \"#fff\",\n      black: \"#000\"\n    }[n.iconMode];\n    if (r) {\n      e.dataset.mono = r === \"#fff\" ? \"white\" : \"black\";\n      e.style.setProperty(\"--mono\", r);\n      if (r !== i(n.tile)) e.setAttribute(\"data-plate\", \"\");\n    }\n    if (n.iconMode === \"gray\") e.setAttribute(\"data-gray\", \"\");\n  }\n  function c(t, e) {\n    const n = matchMedia(\"(prefers-color-scheme: dark)\");\n    const o = [];\n    for (let e = t.parentElement; e; e = e.parentElement) o.push(e);\n    function s() {\n      for (const t of o) {\n        for (const e of [ t.dataset.theme, t.dataset.bsTheme, t.dataset.colorScheme, ...t.classList ]) {\n          const t = /^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];\n          if (t) return t.toLowerCase();\n        }\n      }\n      const t = getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g, \"\").trim();\n      return t === \"dark\" || t === \"light\" ? t : n.matches ? \"dark\" : \"light\";\n    }\n    let i;\n    const r = new MutationObserver(a);\n    function a() {\n      if (!t.isConnected) {\n        r.disconnect();\n        n.removeEventListener(\"change\", a);\n        return;\n      }\n      const o = s();\n      if (o !== i) {\n        i = o;\n        e(o);\n      }\n    }\n    for (const t of o) r.observe(t, {\n      childList: true,\n      attributes: true,\n      attributeFilter: [ \"class\", \"data-theme\", \"data-bs-theme\", \"data-color-scheme\", \"style\" ]\n    });\n    n.addEventListener(\"change\", a);\n    a();\n  }\n  function d(t, e, n, r) {\n    \"use strict\";\n    const d = document.currentScript;\n    const m = r ? r.doc : document;\n    const u = m.createElement(\"div\");\n    const p = u.attachShadow({\n      mode: \"open\"\n    });\n    const f = e.indexOf(\"</style>\");\n    let h = e.slice(e.indexOf(\"<style>\") + 7, f);\n    p.innerHTML = e.slice(f + 8);\n    if (m.defaultView) {\n      if (\"adoptedStyleSheets\" in p) {\n        const t = new m.defaultView.CSSStyleSheet;\n        t.replaceSync(h);\n        p.adoptedStyleSheets = [ t ];\n      } else {\n        const t = m.createElement(\"style\");\n        if (d?.nonce) t.nonce = d.nonce;\n        t.textContent = h;\n        p.prepend(t);\n      }\n    }\n    const y = t => p.querySelector(t);\n    const g = y(\"#shareModal\");\n    const b = y(\"#openShare\");\n    const w = y(\".m-cp\");\n    const x = y(\"[data-destinations]\");\n    const v = y(\".m-slack\");\n    const C = y(\".m-native\");\n    u.lang = t.lang;\n    const S = new Map;\n    const k = new Map(t.custom.map(t => [ t.id, t ]));\n    for (const t of x.querySelectorAll(\"[data-service]\")) {\n      const e = k.get(t.dataset.service);\n      t.style.setProperty(\"--stripe\", e.color);\n      if (!r?.serialize) t.firstElementChild.append(s(m, e));\n      t.append(\" \" + e.name);\n      S.set(t, e);\n    }\n    function E(t, e, o) {\n      if (e === \"auto\") delete x.dataset.labels; else x.dataset.labels = e;\n      g.toggleAttribute(\"data-scaled\", o !== \"16\");\n      if (o === \"16\") g.style.removeProperty(\"--glyph-size\"); else g.style.setProperty(\"--glyph-size\", o + \"px\");\n      const s = Array.from(x.querySelectorAll(\".m-item\"));\n      const i = t > 0;\n      const r = Math.max(1, i ? Math.min(t, s.length) : Math.ceil(s.length / -t));\n      const a = x.contains(p.activeElement) ? p.activeElement : null;\n      if (i) {\n        if (x.firstElementChild?.classList.contains(\"stack\")) x.replaceChildren(...s);\n      } else {\n        const e = m.createDocumentFragment(), o = -t;\n        for (let t = 0; t < s.length; t += o) {\n          const n = m.createElement(\"div\");\n          n.className = \"stack\";\n          n.append(...s.slice(t, t + o));\n          e.append(n);\n        }\n        x.replaceChildren(e);\n        if (n.layouts && C?.hidden && C.parentElement.childElementCount === 1) C.parentElement.hidden = true;\n      }\n      x.dataset.limit = t;\n      g.style.setProperty(\"--limit\", (r === 1 ? 330 : 60 + 220 * r) + \"px\");\n      if (g.open) q();\n      if (a && p.activeElement !== a) a.focus();\n    }\n    const P = Array.from(x.querySelectorAll(\"a.m-item\"), t => t.textContent.trim());\n    const L = n.suffix;\n    const A = t.subMode === \"auto\" ? P.slice(0, 3).join(\", \") + (P.length > 3 ? L : \"\") : t.subMode === \"custom\" ? t.sub : \"\";\n    y(\".main-txt\").textContent = t.title;\n    y(\".sub-txt\").textContent = A;\n    const M = y(\".modal-title\");\n    if (t.heading.trim()) M.textContent = t.heading; else {\n      M.remove();\n      g.removeAttribute(\"aria-labelledby\");\n      g.setAttribute(\"aria-label\", t.title);\n    }\n    y(\".close-mod\").setAttribute(\"aria-label\", n.close);\n    if (w) w.lastElementChild.textContent = t.copyText || n.copy;\n    if (C) C.lastChild.textContent = \" \" + n.more;\n    if (t.buttonTheme !== \"both\") a(b, t);\n    if (t.theme !== \"both\") l(g, x, t, t.theme);\n    for (const t of x.querySelectorAll(\".m-item\")) {\n      t.title = t === v ? n.slack : t.textContent.trim();\n    }\n    if (!n.layouts) E(t.layout === \"horizontal\" ? t.perRow : -t.perColumn, t.labels, t.iconSize);\n    if (r?.serialize) return r.serialize(t, n, p, h, b, g, x);\n    if (r) {\n      m.body.replaceChildren(u);\n      g.classList.add(\"demo\");\n      g.addEventListener(\"click\", t => {\n        const e = t.target.closest(\"a\");\n        if (e) {\n          t.preventDefault();\n          r.inspect(e.href);\n        }\n      });\n    } else if (d && m.body.contains(d)) {\n      d.before(u);\n    } else {\n      m.body.append(u);\n    }\n    if (t.buttonTheme === \"both\" || t.theme === \"both\") {\n      c(u, e => {\n        if (t.buttonTheme === \"both\") a(b, e === \"light\" ? t.buttonAlternate : t);\n        if (t.theme === \"both\") l(g, x, e === \"light\" ? t.alternate : t, e);\n        if (g.open) q();\n      });\n    }\n    function q() {\n      const t = x.clientWidth;\n      if (!t) return;\n      const e = +x.dataset.limit, n = e > 0;\n      const o = x.childElementCount - Number(!!x.lastElementChild?.hidden);\n      const s = parseFloat(m.defaultView.getComputedStyle(x).columnGap);\n      const i = x.dataset.labels;\n      const r = i === \"show\" || !n && !i ? 165 : 44;\n      const a = Math.max(1, Math.min(o, n ? e : o, Math.floor((t + s) / (r + s))));\n      x.style.setProperty(\"--columns\", a);\n      x.toggleAttribute(\"data-tight\", i === \"hide\" || !i && (t + s) / a - s < 145);\n      x.toggleAttribute(\"data-single\", a > 1 && o % a === 1);\n    }\n    function T(t) {\n      if (t) {\n        if (n.layouts) {\n          const t = m.defaultView.matchMedia(\"(min-width: 768px)\");\n          const e = () => E(...n.layouts[t.matches ? 0 : 1]);\n          e();\n          t.addEventListener(\"change\", e);\n          g.addEventListener(\"close\", () => t.removeEventListener(\"change\", e), {\n            once: true\n          });\n        }\n        if (r) g.setAttribute(\"open\", \"\"); else g.showModal();\n        q();\n        const t = new ResizeObserver(q);\n        t.observe(x);\n        g.addEventListener(\"close\", () => t.disconnect(), {\n          once: true\n        });\n      } else g.close();\n      if (r) {\n        y(\"[data-launcher]\").style.display = t ? \"none\" : \"flex\";\n        r.change(t);\n      }\n    }\n    function z() {\n      const t = i(r ? \"https://example.org/post\" : window.location.href, n.filters);\n      const e = r ? \"Sample post\" : document.title;\n      return {\n        url: t,\n        title: e,\n        text: e ? e + \" \" + t : t\n      };\n    }\n    function R() {\n      for (const t of [ 'meta[property=\"og:image\"]', 'meta[name=\"twitter:image\"]', 'link[rel=\"image_src\"]', \"img[data-pin-media]:not([data-pin-nopin])\", \"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\" ]) {\n        const e = document.querySelector(t);\n        const o = e?.content || e?.href || e?.dataset.pinMedia || e?.currentSrc || e?.getAttribute(\"src\");\n        if (!o?.trim()) continue;\n        try {\n          const t = new URL(o, document.baseURI);\n          if (t.protocol === \"https:\" || t.protocol === \"http:\") return i(t.href, n.filters);\n        } catch {}\n      }\n    }\n    function I() {\n      const {url: t, title: e, text: n} = z();\n      for (const [n, s] of S) {\n        n.href = o(s.template, t, e);\n      }\n      const s = (t, e, n) => {\n        if (!g.querySelector(t)) return;\n        const o = new URL(e);\n        o.search = new URLSearchParams(n).toString();\n        g.querySelector(t).href = o.href;\n      };\n      s(\".m-wa\", \"https://api.whatsapp.com/send\", {\n        text: n\n      });\n      s(\".m-rd\", \"https://www.reddit.com/submit\", {\n        url: t,\n        title: e\n      });\n      s(\".m-tg\", \"https://t.me/share/url\", {\n        url: t,\n        text: e\n      });\n      s(\".m-x\", \"https://twitter.com/intent/tweet\", {\n        url: t,\n        text: e\n      });\n      s(\".m-fb\", \"https://www.facebook.com/sharer/sharer.php\", {\n        u: t\n      });\n      const i = {\n        url: t,\n        description: e\n      };\n      const a = !r && g.querySelector(\".m-pin\") && R();\n      if (a) i.media = a;\n      s(\".m-pin\", \"https://www.pinterest.com/pin/create/button/\", i);\n      s(\".m-li\", \"https://www.linkedin.com/sharing/share-offsite/\", {\n        url: t\n      });\n      s(\".m-bs\", \"https://bsky.app/intent/compose\", {\n        text: n\n      });\n      if (g.querySelector(\".m-ma\")) g.querySelector(\".m-ma\").href = \"https://share.joinmastodon.org/#text=\" + encodeURIComponent(n);\n      s(\".m-th\", \"https://www.threads.com/intent/post\", {\n        text: n\n      });\n    }\n    b.onclick = () => {\n      I();\n      T(true);\n      x.scrollTop = 0;\n      y(\".modal-glass\").scrollTop = 0;\n    };\n    I();\n    for (const t of [ \"click\", \"pointerdown\", \"contextmenu\", \"auxclick\" ]) {\n      x.addEventListener(t, t => {\n        if (t.target.closest(\"a.m-item\")) I();\n      }, true);\n    }\n    y(\".close-mod\").onclick = () => T(false);\n    g.addEventListener(\"click\", t => {\n      if (t.target === g) T(false);\n    });\n    function U(t, e, n, o) {\n      const s = e.textContent;\n      let i;\n      t.onclick = async () => {\n        const r = n(z());\n        try {\n          await navigator.clipboard.writeText(r);\n        } catch {\n          window.prompt(t.title || s, r);\n          return;\n        }\n        e.textContent = o;\n        t.setAttribute(\"data-copied\", \"\");\n        clearTimeout(i);\n        i = setTimeout(() => {\n          e.textContent = s;\n          t.removeAttribute(\"data-copied\");\n        }, 2e3);\n      };\n    }\n    if (w) U(w, w.lastElementChild, t => t.url, n.done);\n    if (v && !r) U(v, v.lastElementChild, t => t.text, n.copied);\n    if (C && (r || typeof navigator.share === \"function\")) {\n      C.hidden = false;\n      C.onclick = async () => {\n        const {title: t, url: e, text: o} = z();\n        if (r) return r.inspect(o);\n        try {\n          await navigator.share({\n            title: t,\n            text: t,\n            url: e\n          });\n        } catch (t) {\n          if (t?.name !== \"AbortError\") window.prompt(n.copy, e);\n        }\n      };\n    }\n    if (C?.hidden && C.parentElement !== x && C.parentElement.childElementCount === 1) C.parentElement.hidden = true;\n    if (!x.querySelector(\".m-item:not([hidden])\")) x.hidden = true;\n    if (r && r.open) T(true);\n  }\n  const m = () => d(t, e, n);\n  if (document.body) m(); else document.addEventListener(\"DOMContentLoaded\", m, {\n    once: true\n  });\n}","fields":["lang","title","heading","copyText","subMode","sub","icon","style","size","width","radius","fill","ink","accent","second","align","animate","theme","layout","copy","native","order","selected","custom","stripTracking","stripSensitive","stripHash","stripQuery","iconSize","perRow","perColumn","mobileLayout","mobilePerRow","mobilePerColumn","buttonShadow","hover","buttonImage","surface","tile","line","stroke","modalShadow","iconMode","labels","mobileLabels","mobileIconSize","outline","alternate","buttonTheme","buttonAlternate"],"shortKeys":"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWX","targets":{"wa":["https://api.whatsapp.com/send",[["text","text"]]],"rd":["https://www.reddit.com/submit",[["url","url"],["title","title"]]],"tg":["https://t.me/share/url",[["url","url"],["text","title"]]],"x":["https://twitter.com/intent/tweet",[["url","url"],["text","title"]]],"fb":["https://www.facebook.com/sharer/sharer.php",[["u","url"]]],"li":["https://www.linkedin.com/sharing/share-offsite/",[["url","url"]]],"bs":["https://bsky.app/intent/compose",[["text","text"]]],"th":["https://www.threads.com/intent/post",[["text","text"]]]},"scripts":["!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:null},o=document.currentScript,[r,c]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function i(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function l(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+i(1)}return e[t]}}function a(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+i(n)}do{o=i(1);const t=i(2);if(!t){r=r+7&-8;let t=i(16);for(i(16);t--;)n[c++]=i(8);continue}let e,s;if(1===t)e=l(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),s=l(Array(32).fill(5));else{const t=257+i(5),n=1+i(5),o=4+i(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=i(3);const a=l(r);for(;c.length<t+n;){const t=a();if(t<16)c.push(t);else{const e=18===t?11+i(7):3+i(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=l(c.slice(0,t)),s=l(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+a(t-257,2);const o=1+a(s(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),i=()=>function(t,e,n){const r=document,c=r.createElement(\"div\"),i=c.attachShadow({mode:\"open\"}),[l,a]=e;if(i.innerHTML=a,\"adoptedStyleSheets\"in i){const t=new CSSStyleSheet;t.replaceSync(l),i.adoptedStyleSheets=[t]}else{const t=r.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=l,i.prepend(t)}const s=t=>i.querySelector(t),d=s(\"#shareModal\"),u=s(\"#openShare\"),f=s(\".m-cp\"),h=s(\"[data-destinations]\"),m=s(\".m-slack\"),p=s(\".m-native\");function w(){const t=h.clientWidth;if(!t)return;const e=+h.dataset.limit,n=e>0,o=h.childElementCount-Number(!!h.lastElementChild?.hidden),c=parseFloat(r.defaultView.getComputedStyle(h).columnGap),i=h.dataset.labels,l=\"show\"===i||!n&&!i?165:44,a=Math.max(1,Math.min(o,n?e:o,Math.floor((t+c)/(l+c))));h.style.setProperty(\"--columns\",a),h.toggleAttribute(\"data-tight\",\"hide\"===i||!i&&(t+c)/a-c<145),h.toggleAttribute(\"data-single\",a>1&&o%a===1)}function y(t){if(t){d.showModal(),w();const t=new ResizeObserver(w);t.observe(h),d.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else d.close()}function g(){const t=window.location.href,e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function S(){const t=g(),{url:e,title:o,text:r}=t,c=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),s(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];c(\".m-\"+e,o,n)}s(\".m-ma\")&&(s(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}c.lang=t.lang,o&&r.body.contains(o)?o.before(c):r.body.append(c),u.onclick=()=>{S(),y(!0),h.scrollTop=0,s(\".modal-glass\").scrollTop=0},S();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])h.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&S()},!0);function E(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const i=n(g());try{await navigator.clipboard.writeText(i)}catch{return void window.prompt(t.title||r,i)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}s(\".close-mod\").onclick=()=>y(!1),d.addEventListener(\"click\",t=>{t.target===d&&y(!1)}),f&&E(f,f.lastElementChild,t=>t.url,n.done),m&&E(m,m.lastElementChild,t=>t.text,n.copied),p&&\"function\"==typeof navigator.share&&(p.hidden=!1,p.onclick=async()=>{const{title:t,url:e,text:o}=g();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),p?.hidden&&p.parentElement!==h&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0),h.querySelector(\".m-item:not([hidden])\")||(h.hidden=!0)}(n,r,c);document.body?i():document.addEventListener(\"DOMContentLoaded\",i,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:null},o=document.currentScript,[r,c]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function i(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function a(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+i(1)}return e[t]}}function l(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+i(n)}do{o=i(1);const t=i(2);if(!t){r=r+7&-8;let t=i(16);for(i(16);t--;)n[c++]=i(8);continue}let e,s;if(1===t)e=a(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),s=a(Array(32).fill(5));else{const t=257+i(5),n=1+i(5),o=4+i(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=i(3);const l=a(r);for(;c.length<t+n;){const t=l();if(t<16)c.push(t);else{const e=18===t?11+i(7):3+i(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=a(c.slice(0,t)),s=a(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+l(t-257,2);const o=1+l(s(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),i=()=>function(t,e,n){const r=document,c=r.createElement(\"div\"),i=c.attachShadow({mode:\"open\"}),[a,l]=e;if(i.innerHTML=l,\"adoptedStyleSheets\"in i){const t=new CSSStyleSheet;t.replaceSync(a),i.adoptedStyleSheets=[t]}else{const t=r.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=a,i.prepend(t)}const s=t=>i.querySelector(t),d=s(\"#shareModal\"),m=s(\"#openShare\"),u=s(\".m-cp\"),f=s(\"[data-destinations]\"),h=s(\".m-slack\"),p=s(\".m-native\");function w(){const t=f.clientWidth;if(!t)return;const e=+f.dataset.limit,n=e>0,o=f.childElementCount-Number(!!f.lastElementChild?.hidden),c=parseFloat(r.defaultView.getComputedStyle(f).columnGap),i=f.dataset.labels,a=\"show\"===i||!n&&!i?165:44,l=Math.max(1,Math.min(o,n?e:o,Math.floor((t+c)/(a+c))));f.style.setProperty(\"--columns\",l),f.toggleAttribute(\"data-tight\",\"hide\"===i||!i&&(t+c)/l-c<145),f.toggleAttribute(\"data-single\",l>1&&o%l===1)}function g(t){if(t){d.showModal(),w();const t=new ResizeObserver(w);t.observe(f),d.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else d.close()}function y(){const t=window.location.href,e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function S(){const t=y(),{url:e,title:o,text:r}=t,c=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),s(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];c(\".m-\"+e,o,n)}const i={url:e,description:o},a=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),n=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(n?.trim())try{const t=new URL(n,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return t.href}catch{}}}();a&&(i.media=a),c(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",i),s(\".m-ma\")&&(s(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}c.lang=t.lang,o&&r.body.contains(o)?o.before(c):r.body.append(c),m.onclick=()=>{S(),g(!0),f.scrollTop=0,s(\".modal-glass\").scrollTop=0},S();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])f.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&S()},!0);function E(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const i=n(y());try{await navigator.clipboard.writeText(i)}catch{return void window.prompt(t.title||r,i)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}s(\".close-mod\").onclick=()=>g(!1),d.addEventListener(\"click\",t=>{t.target===d&&g(!1)}),u&&E(u,u.lastElementChild,t=>t.url,n.done),h&&E(h,h.lastElementChild,t=>t.text,n.copied),p&&\"function\"==typeof navigator.share&&(p.hidden=!1,p.onclick=async()=>{const{title:t,url:e,text:o}=y();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),p?.hidden&&p.parentElement!==f&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0),f.querySelector(\".m-item:not([hidden])\")||(f.hidden=!0)}(n,r,c);document.body?i():document.addEventListener(\"DOMContentLoaded\",i,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:t.x??t[23]},o=document.currentScript;function r(t,e,n){return t.replace(/\\{(url|title)\\}/g,(t,o)=>{const r=\"url\"===o?e:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(t,e){const n=t.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(e.svg.replace(/\\bcurrentColor\\b/gi,e.color)),n}const[l,i]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function l(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function i(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+l(1)}return e[t]}}function a(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+l(n)}do{o=l(1);const t=l(2);if(!t){r=r+7&-8;let t=l(16);for(l(16);t--;)n[c++]=l(8);continue}let e,s;if(1===t)e=i(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),s=i(Array(32).fill(5));else{const t=257+l(5),n=1+l(5),o=4+l(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=l(3);const a=i(r);for(;c.length<t+n;){const t=a();if(t<16)c.push(t);else{const e=18===t?11+l(7):3+l(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=i(c.slice(0,t)),s=i(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+a(t-257,2);const o=1+a(s(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),a=()=>function(t,e,n){const l=document,i=l.createElement(\"div\"),a=i.attachShadow({mode:\"open\"}),[s,d]=e;if(a.innerHTML=d,\"adoptedStyleSheets\"in a){const t=new CSSStyleSheet;t.replaceSync(s),a.adoptedStyleSheets=[t]}else{const t=l.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=s,a.prepend(t)}const u=t=>a.querySelector(t),m=u(\"#shareModal\"),f=u(\"#openShare\"),h=u(\".m-cp\"),p=u(\"[data-destinations]\"),g=u(\".m-slack\"),w=u(\".m-native\");i.lang=t.lang;const y=new Map,S=new Map(t.custom.map(t=>[t.id,t]));for(const t of p.querySelectorAll(\"[data-service]\")){const e=S.get(t.dataset.service);t.style.setProperty(\"--stripe\",e.color),t.firstElementChild.append(c(l,e)),y.set(t,e)}function E(){const t=p.clientWidth;if(!t)return;const e=+p.dataset.limit,n=e>0,o=p.childElementCount-Number(!!p.lastElementChild?.hidden),r=parseFloat(l.defaultView.getComputedStyle(p).columnGap),c=p.dataset.labels,i=\"show\"===c||!n&&!c?165:44,a=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(i+r))));p.style.setProperty(\"--columns\",a),p.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+r)/a-r<145),p.toggleAttribute(\"data-single\",a>1&&o%a===1)}function C(t){if(t){m.showModal(),E();const t=new ResizeObserver(E);t.observe(p),m.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else m.close()}function b(){const t=window.location.href,e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function v(){const t=b(),{url:e,title:o,text:c}=t;for(const[t,n]of y)t.href=r(n.template,e,o);const l=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),u(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];l(\".m-\"+e,o,n)}u(\".m-ma\")&&(u(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&l.body.contains(o)?o.before(i):l.body.append(i),f.onclick=()=>{v(),C(!0),p.scrollTop=0,u(\".modal-glass\").scrollTop=0},v();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])p.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&v()},!0);function x(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const l=n(b());try{await navigator.clipboard.writeText(l)}catch{return void window.prompt(t.title||r,l)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}u(\".close-mod\").onclick=()=>C(!1),m.addEventListener(\"click\",t=>{t.target===m&&C(!1)}),h&&x(h,h.lastElementChild,t=>t.url,n.done),g&&x(g,g.lastElementChild,t=>t.text,n.copied),w&&\"function\"==typeof navigator.share&&(w.hidden=!1,w.onclick=async()=>{const{title:t,url:e,text:o}=b();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),w?.hidden&&w.parentElement!==p&&1===w.parentElement.childElementCount&&(w.parentElement.hidden=!0),p.querySelector(\".m-item:not([hidden])\")||(p.hidden=!0)}(n,l,i);document.body?a():document.addEventListener(\"DOMContentLoaded\",a,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:t.x??t[23]},o=document.currentScript;function r(t,e,n){return t.replace(/\\{(url|title)\\}/g,(t,o)=>{const r=\"url\"===o?e:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(t,e){const n=t.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(e.svg.replace(/\\bcurrentColor\\b/gi,e.color)),n}const[i,a]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function i(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function a(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+i(1)}return e[t]}}function l(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+i(n)}do{o=i(1);const t=i(2);if(!t){r=r+7&-8;let t=i(16);for(i(16);t--;)n[c++]=i(8);continue}let e,s;if(1===t)e=a(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),s=a(Array(32).fill(5));else{const t=257+i(5),n=1+i(5),o=4+i(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=i(3);const l=a(r);for(;c.length<t+n;){const t=l();if(t<16)c.push(t);else{const e=18===t?11+i(7):3+i(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=a(c.slice(0,t)),s=a(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+l(t-257,2);const o=1+l(s(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),l=()=>function(t,e,n){const i=document,a=i.createElement(\"div\"),l=a.attachShadow({mode:\"open\"}),[s,d]=e;if(l.innerHTML=d,\"adoptedStyleSheets\"in l){const t=new CSSStyleSheet;t.replaceSync(s),l.adoptedStyleSheets=[t]}else{const t=i.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=s,l.prepend(t)}const m=t=>l.querySelector(t),u=m(\"#shareModal\"),f=m(\"#openShare\"),p=m(\".m-cp\"),h=m(\"[data-destinations]\"),g=m(\".m-slack\"),w=m(\".m-native\");a.lang=t.lang;const y=new Map,S=new Map(t.custom.map(t=>[t.id,t]));for(const t of h.querySelectorAll(\"[data-service]\")){const e=S.get(t.dataset.service);t.style.setProperty(\"--stripe\",e.color),t.firstElementChild.append(c(i,e)),y.set(t,e)}function E(){const t=h.clientWidth;if(!t)return;const e=+h.dataset.limit,n=e>0,o=h.childElementCount-Number(!!h.lastElementChild?.hidden),r=parseFloat(i.defaultView.getComputedStyle(h).columnGap),c=h.dataset.labels,a=\"show\"===c||!n&&!c?165:44,l=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(a+r))));h.style.setProperty(\"--columns\",l),h.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+r)/l-r<145),h.toggleAttribute(\"data-single\",l>1&&o%l===1)}function b(t){if(t){u.showModal(),E();const t=new ResizeObserver(E);t.observe(h),u.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else u.close()}function C(){const t=window.location.href,e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function v(){const t=C(),{url:e,title:o,text:c}=t;for(const[t,n]of y)t.href=r(n.template,e,o);const i=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),m(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];i(\".m-\"+e,o,n)}const a={url:e,description:o},l=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),n=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(n?.trim())try{const t=new URL(n,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return t.href}catch{}}}();l&&(a.media=l),i(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",a),m(\".m-ma\")&&(m(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&i.body.contains(o)?o.before(a):i.body.append(a),f.onclick=()=>{v(),b(!0),h.scrollTop=0,m(\".modal-glass\").scrollTop=0},v();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])h.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&v()},!0);function x(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const i=n(C());try{await navigator.clipboard.writeText(i)}catch{return void window.prompt(t.title||r,i)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}m(\".close-mod\").onclick=()=>b(!1),u.addEventListener(\"click\",t=>{t.target===u&&b(!1)}),p&&x(p,p.lastElementChild,t=>t.url,n.done),g&&x(g,g.lastElementChild,t=>t.text,n.copied),w&&\"function\"==typeof navigator.share&&(w.hidden=!1,w.onclick=async()=>{const{title:t,url:e,text:o}=C();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),w?.hidden&&w.parentElement!==h&&1===w.parentElement.childElementCount&&(w.parentElement.hidden=!0),h.querySelector(\".m-item:not([hidden])\")||(h.hidden=!0)}(n,i,a);document.body?l():document.addEventListener(\"DOMContentLoaded\",l,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:null},o=document.currentScript,[r,i]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,i=0;function c(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function s(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+c(1)}return e[t]}}function l(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+c(n)}do{o=c(1);const t=c(2);if(!t){r=r+7&-8;let t=c(16);for(c(16);t--;)n[i++]=c(8);continue}let e,a;if(1===t)e=s(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),a=s(Array(32).fill(5));else{const t=257+c(5),n=1+c(5),o=4+c(4),r=[],i=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=c(3);const l=s(r);for(;i.length<t+n;){const t=l();if(t<16)i.push(t);else{const e=18===t?11+c(7):3+c(t-14);i.push(...Array(e).fill(16===t?i[i.length-1]:0))}}e=s(i.slice(0,t)),a=s(i.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[i++]=t;else{let e=285===t?258:3+l(t-257,2);const o=1+l(a(),1);for(;e--;)n[i]=n[i-o],i++}}}while(!o);if(i!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),c=()=>function(t,e,n){const r=document,i=r.createElement(\"div\"),c=i.attachShadow({mode:\"open\"}),[s,l]=e;if(c.innerHTML=l,\"adoptedStyleSheets\"in c){const t=new CSSStyleSheet;t.replaceSync(s),c.adoptedStyleSheets=[t]}else{const t=r.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=s,c.prepend(t)}const a=t=>c.querySelector(t),d=a(\"#shareModal\"),u=a(\"#openShare\"),f=a(\".m-cp\"),h=a(\"[data-destinations]\"),m=a(\".m-slack\"),p=a(\".m-native\");function w(){const t=h.clientWidth;if(!t)return;const e=+h.dataset.limit,n=e>0,o=h.childElementCount-Number(!!h.lastElementChild?.hidden),i=parseFloat(r.defaultView.getComputedStyle(h).columnGap),c=h.dataset.labels,s=\"show\"===c||!n&&!c?165:44,l=Math.max(1,Math.min(o,n?e:o,Math.floor((t+i)/(s+i))));h.style.setProperty(\"--columns\",l),h.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+i)/l-i<145),h.toggleAttribute(\"data-single\",l>1&&o%l===1)}function g(t){if(t){d.showModal(),w();const t=new ResizeObserver(w);t.observe(h),d.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else d.close()}function y(){const t=function(t,e){if(!e)return t;const n=t.indexOf(\"#\"),o=n<0||4&e?\"\":t.slice(n),r=n<0?t:t.slice(0,n),i=r.indexOf(\"?\");if(i<0||!(11&e))return r+o;const c=8&e?[]:r.slice(i+1).split(\"&\").filter(t=>{const n=new URLSearchParams(t).keys().next().value||\"\";return!(1&e&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&e&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,i)+(c.length?\"?\"+c.join(\"&\"):\"\")+o}(window.location.href,n.filters),e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function S(){const t=y(),{url:e,title:o,text:r}=t,i=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),a(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];i(\".m-\"+e,o,n)}a(\".m-ma\")&&(a(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}i.lang=t.lang,o&&r.body.contains(o)?o.before(i):r.body.append(i),u.onclick=()=>{S(),g(!0),h.scrollTop=0,a(\".modal-glass\").scrollTop=0},S();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])h.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&S()},!0);function E(t,e,n,o){const r=e.textContent;let i;t.onclick=async()=>{const c=n(y());try{await navigator.clipboard.writeText(c)}catch{return void window.prompt(t.title||r,c)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(i),i=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}a(\".close-mod\").onclick=()=>g(!1),d.addEventListener(\"click\",t=>{t.target===d&&g(!1)}),f&&E(f,f.lastElementChild,t=>t.url,n.done),m&&E(m,m.lastElementChild,t=>t.text,n.copied),p&&\"function\"==typeof navigator.share&&(p.hidden=!1,p.onclick=async()=>{const{title:t,url:e,text:o}=y();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),p?.hidden&&p.parentElement!==h&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0),h.querySelector(\".m-item:not([hidden])\")||(h.hidden=!0)}(n,r,i);document.body?c():document.addEventListener(\"DOMContentLoaded\",c,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:null},o=document.currentScript;function i(t,e){if(!e)return t;const n=t.indexOf(\"#\"),o=n<0||4&e?\"\":t.slice(n),i=n<0?t:t.slice(0,n),r=i.indexOf(\"?\");if(r<0||!(11&e))return i+o;const c=8&e?[]:i.slice(r+1).split(\"&\").filter(t=>{const n=new URLSearchParams(t).keys().next().value||\"\";return!(1&e&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&e&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return i.slice(0,r)+(c.length?\"?\"+c.join(\"&\"):\"\")+o}const[r,c]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let i=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);i=85*i+o-35-(o>60)-(o>92)}for(let t=4;t--;i>>>=8)e[o++]=i}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,i=16,r=0;function c(e){const n=i>>3,o=i%8;if(i+=e,i>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function s(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,i)=>{t===o&&(e[n++]=i)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+c(1)}return e[t]}}function a(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+c(n)}do{o=c(1);const t=c(2);if(!t){i=i+7&-8;let t=c(16);for(c(16);t--;)n[r++]=c(8);continue}let e,l;if(1===t)e=s(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=s(Array(32).fill(5));else{const t=257+c(5),n=1+c(5),o=4+c(4),i=[],r=[];for(let t=0;t<o;t++)i[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=c(3);const a=s(i);for(;r.length<t+n;){const t=a();if(t<16)r.push(t);else{const e=18===t?11+c(7):3+c(t-14);r.push(...Array(e).fill(16===t?r[r.length-1]:0))}}e=s(r.slice(0,t)),l=s(r.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[r++]=t;else{let e=285===t?258:3+a(t-257,2);const o=1+a(l(),1);for(;e--;)n[r]=n[r-o],r++}}}while(!o);if(r!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),s=()=>function(t,e,n){const r=document,c=r.createElement(\"div\"),s=c.attachShadow({mode:\"open\"}),[a,l]=e;if(s.innerHTML=l,\"adoptedStyleSheets\"in s){const t=new CSSStyleSheet;t.replaceSync(a),s.adoptedStyleSheets=[t]}else{const t=r.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=a,s.prepend(t)}const d=t=>s.querySelector(t),u=d(\"#shareModal\"),m=d(\"#openShare\"),f=d(\".m-cp\"),h=d(\"[data-destinations]\"),p=d(\".m-slack\"),g=d(\".m-native\");function w(){const t=h.clientWidth;if(!t)return;const e=+h.dataset.limit,n=e>0,o=h.childElementCount-Number(!!h.lastElementChild?.hidden),i=parseFloat(r.defaultView.getComputedStyle(h).columnGap),c=h.dataset.labels,s=\"show\"===c||!n&&!c?165:44,a=Math.max(1,Math.min(o,n?e:o,Math.floor((t+i)/(s+i))));h.style.setProperty(\"--columns\",a),h.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+i)/a-i<145),h.toggleAttribute(\"data-single\",a>1&&o%a===1)}function y(t){if(t){u.showModal(),w();const t=new ResizeObserver(w);t.observe(h),u.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else u.close()}function S(){const t=i(window.location.href,n.filters),e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function b(){const t=S(),{url:e,title:o,text:r}=t,c=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),d(t).href=o.href};for(const[e,o,i]of n.links){const n={};for(const[e,o]of i)n[e]=t[o];c(\".m-\"+e,o,n)}const s={url:e,description:o},a=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),o=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(o?.trim())try{const t=new URL(o,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return i(t.href,n.filters)}catch{}}}();a&&(s.media=a),c(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",s),d(\".m-ma\")&&(d(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}c.lang=t.lang,o&&r.body.contains(o)?o.before(c):r.body.append(c),m.onclick=()=>{b(),y(!0),h.scrollTop=0,d(\".modal-glass\").scrollTop=0},b();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])h.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&b()},!0);function E(t,e,n,o){const i=e.textContent;let r;t.onclick=async()=>{const c=n(S());try{await navigator.clipboard.writeText(c)}catch{return void window.prompt(t.title||i,c)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(r),r=setTimeout(()=>{e.textContent=i,t.removeAttribute(\"data-copied\")},2e3)}}d(\".close-mod\").onclick=()=>y(!1),u.addEventListener(\"click\",t=>{t.target===u&&y(!1)}),f&&E(f,f.lastElementChild,t=>t.url,n.done),p&&E(p,p.lastElementChild,t=>t.text,n.copied),g&&\"function\"==typeof navigator.share&&(g.hidden=!1,g.onclick=async()=>{const{title:t,url:e,text:o}=S();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),g?.hidden&&g.parentElement!==h&&1===g.parentElement.childElementCount&&(g.parentElement.hidden=!0),h.querySelector(\".m-item:not([hidden])\")||(h.hidden=!0)}(n,r,c);document.body?s():document.addEventListener(\"DOMContentLoaded\",s,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:t.x??t[23]},o=document.currentScript;function r(t,e,n){return t.replace(/\\{(url|title)\\}/g,(t,o)=>{const r=\"url\"===o?e:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(t,e){const n=t.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(e.svg.replace(/\\bcurrentColor\\b/gi,e.color)),n}const[i,s]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function i(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function s(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+i(1)}return e[t]}}function l(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+i(n)}do{o=i(1);const t=i(2);if(!t){r=r+7&-8;let t=i(16);for(i(16);t--;)n[c++]=i(8);continue}let e,a;if(1===t)e=s(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),a=s(Array(32).fill(5));else{const t=257+i(5),n=1+i(5),o=4+i(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=i(3);const l=s(r);for(;c.length<t+n;){const t=l();if(t<16)c.push(t);else{const e=18===t?11+i(7):3+i(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=s(c.slice(0,t)),a=s(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+l(t-257,2);const o=1+l(a(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),l=()=>function(t,e,n){const i=document,s=i.createElement(\"div\"),l=s.attachShadow({mode:\"open\"}),[a,d]=e;if(l.innerHTML=d,\"adoptedStyleSheets\"in l){const t=new CSSStyleSheet;t.replaceSync(a),l.adoptedStyleSheets=[t]}else{const t=i.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=a,l.prepend(t)}const u=t=>l.querySelector(t),f=u(\"#shareModal\"),m=u(\"#openShare\"),h=u(\".m-cp\"),p=u(\"[data-destinations]\"),g=u(\".m-slack\"),w=u(\".m-native\");s.lang=t.lang;const y=new Map,S=new Map(t.custom.map(t=>[t.id,t]));for(const t of p.querySelectorAll(\"[data-service]\")){const e=S.get(t.dataset.service);t.style.setProperty(\"--stripe\",e.color),t.firstElementChild.append(c(i,e)),y.set(t,e)}function E(){const t=p.clientWidth;if(!t)return;const e=+p.dataset.limit,n=e>0,o=p.childElementCount-Number(!!p.lastElementChild?.hidden),r=parseFloat(i.defaultView.getComputedStyle(p).columnGap),c=p.dataset.labels,s=\"show\"===c||!n&&!c?165:44,l=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(s+r))));p.style.setProperty(\"--columns\",l),p.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+r)/l-r<145),p.toggleAttribute(\"data-single\",l>1&&o%l===1)}function b(t){if(t){f.showModal(),E();const t=new ResizeObserver(E);t.observe(p),f.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else f.close()}function x(){const t=function(t,e){if(!e)return t;const n=t.indexOf(\"#\"),o=n<0||4&e?\"\":t.slice(n),r=n<0?t:t.slice(0,n),c=r.indexOf(\"?\");if(c<0||!(11&e))return r+o;const i=8&e?[]:r.slice(c+1).split(\"&\").filter(t=>{const n=new URLSearchParams(t).keys().next().value||\"\";return!(1&e&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&e&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,c)+(i.length?\"?\"+i.join(\"&\"):\"\")+o}(window.location.href,n.filters),e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function v(){const t=x(),{url:e,title:o,text:c}=t;for(const[t,n]of y)t.href=r(n.template,e,o);const i=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),u(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];i(\".m-\"+e,o,n)}u(\".m-ma\")&&(u(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&i.body.contains(o)?o.before(s):i.body.append(s),m.onclick=()=>{v(),b(!0),p.scrollTop=0,u(\".modal-glass\").scrollTop=0},v();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])p.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&v()},!0);function C(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const i=n(x());try{await navigator.clipboard.writeText(i)}catch{return void window.prompt(t.title||r,i)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}u(\".close-mod\").onclick=()=>b(!1),f.addEventListener(\"click\",t=>{t.target===f&&b(!1)}),h&&C(h,h.lastElementChild,t=>t.url,n.done),g&&C(g,g.lastElementChild,t=>t.text,n.copied),w&&\"function\"==typeof navigator.share&&(w.hidden=!1,w.onclick=async()=>{const{title:t,url:e,text:o}=x();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),w?.hidden&&w.parentElement!==p&&1===w.parentElement.childElementCount&&(w.parentElement.hidden=!0),p.querySelector(\".m-item:not([hidden])\")||(p.hidden=!0)}(n,i,s);document.body?l():document.addEventListener(\"DOMContentLoaded\",l,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:t.x??t[23]},o=document.currentScript;function r(t,e,n){return t.replace(/\\{(url|title)\\}/g,(t,o)=>{const r=\"url\"===o?e:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function i(t,e){const n=t.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(e.svg.replace(/\\bcurrentColor\\b/gi,e.color)),n}function c(t,e){if(!e)return t;const n=t.indexOf(\"#\"),o=n<0||4&e?\"\":t.slice(n),r=n<0?t:t.slice(0,n),i=r.indexOf(\"?\");if(i<0||!(11&e))return r+o;const c=8&e?[]:r.slice(i+1).split(\"&\").filter(t=>{const n=new URLSearchParams(t).keys().next().value||\"\";return!(1&e&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&e&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,i)+(c.length?\"?\"+c.join(\"&\"):\"\")+o}const[s,a]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,i=0;function c(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function s(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+c(1)}return e[t]}}function a(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+c(n)}do{o=c(1);const t=c(2);if(!t){r=r+7&-8;let t=c(16);for(c(16);t--;)n[i++]=c(8);continue}let e,l;if(1===t)e=s(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=s(Array(32).fill(5));else{const t=257+c(5),n=1+c(5),o=4+c(4),r=[],i=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=c(3);const a=s(r);for(;i.length<t+n;){const t=a();if(t<16)i.push(t);else{const e=18===t?11+c(7):3+c(t-14);i.push(...Array(e).fill(16===t?i[i.length-1]:0))}}e=s(i.slice(0,t)),l=s(i.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[i++]=t;else{let e=285===t?258:3+a(t-257,2);const o=1+a(l(),1);for(;e--;)n[i]=n[i-o],i++}}}while(!o);if(i!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),l=()=>function(t,e,n){const s=document,a=s.createElement(\"div\"),l=a.attachShadow({mode:\"open\"}),[d,m]=e;if(l.innerHTML=m,\"adoptedStyleSheets\"in l){const t=new CSSStyleSheet;t.replaceSync(d),l.adoptedStyleSheets=[t]}else{const t=s.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=d,l.prepend(t)}const u=t=>l.querySelector(t),f=u(\"#shareModal\"),p=u(\"#openShare\"),h=u(\".m-cp\"),g=u(\"[data-destinations]\"),w=u(\".m-slack\"),y=u(\".m-native\");a.lang=t.lang;const S=new Map,b=new Map(t.custom.map(t=>[t.id,t]));for(const t of g.querySelectorAll(\"[data-service]\")){const e=b.get(t.dataset.service);t.style.setProperty(\"--stripe\",e.color),t.firstElementChild.append(i(s,e)),S.set(t,e)}function E(){const t=g.clientWidth;if(!t)return;const e=+g.dataset.limit,n=e>0,o=g.childElementCount-Number(!!g.lastElementChild?.hidden),r=parseFloat(s.defaultView.getComputedStyle(g).columnGap),i=g.dataset.labels,c=\"show\"===i||!n&&!i?165:44,a=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(c+r))));g.style.setProperty(\"--columns\",a),g.toggleAttribute(\"data-tight\",\"hide\"===i||!i&&(t+r)/a-r<145),g.toggleAttribute(\"data-single\",a>1&&o%a===1)}function x(t){if(t){f.showModal(),E();const t=new ResizeObserver(E);t.observe(g),f.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else f.close()}function k(){const t=c(window.location.href,n.filters),e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function v(){const t=k(),{url:e,title:o,text:i}=t;for(const[t,n]of S)t.href=r(n.template,e,o);const s=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),u(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];s(\".m-\"+e,o,n)}const a={url:e,description:o},l=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),o=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(o?.trim())try{const t=new URL(o,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return c(t.href,n.filters)}catch{}}}();l&&(a.media=l),s(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",a),u(\".m-ma\")&&(u(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(i))}o&&s.body.contains(o)?o.before(a):s.body.append(a),p.onclick=()=>{v(),x(!0),g.scrollTop=0,u(\".modal-glass\").scrollTop=0},v();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])g.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&v()},!0);function C(t,e,n,o){const r=e.textContent;let i;t.onclick=async()=>{const c=n(k());try{await navigator.clipboard.writeText(c)}catch{return void window.prompt(t.title||r,c)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(i),i=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}u(\".close-mod\").onclick=()=>x(!1),f.addEventListener(\"click\",t=>{t.target===f&&x(!1)}),h&&C(h,h.lastElementChild,t=>t.url,n.done),w&&C(w,w.lastElementChild,t=>t.text,n.copied),y&&\"function\"==typeof navigator.share&&(y.hidden=!1,y.onclick=async()=>{const{title:t,url:e,text:o}=k();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),y?.hidden&&y.parentElement!==g&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0),g.querySelector(\".m-item:not([hidden])\")||(g.hidden=!0)}(n,s,a);document.body?l():document.addEventListener(\"DOMContentLoaded\",l,{once:!0})}","!async function(e,t){\"use strict\";const n={lang:e.a??e[0],custom:null},o=document.currentScript,[r,c]=await async function(e,t){const n=function(e){const t=new Uint8Array(4*e.length/5);for(let n=0,o=0;n<e.length;n+=5){let r=0;for(let t=Math.min(5,e.length-n);t;){const o=e.charCodeAt(n+--t);r=85*r+o-35-(o>60)-(o>92)}for(let e=4;e--;r>>>=8)t[o++]=r}return t}(e);if(\"function\"==typeof DecompressionStream)try{const e=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(e).json()}catch{}return JSON.parse((new TextDecoder).decode(function(e,t){const n=new Uint8Array(t);let o,r=16,c=0;function l(t){const n=r>>3,o=r%8;if(r+=t,r>8*e.length)throw Error();return(e[n]|e[n+1]<<8|e[n+2]<<16)>>>o&(1<<t)-1}function a(e){const t=[];let n=1;for(let o=1;o<=15;o++)n*=2,e.forEach((e,r)=>{e===o&&(t[n++]=r)});return()=>{let e=1;for(;void 0===t[e];){if(e>=32768)throw Error();e=2*e+l(1)}return t[e]}}function i(e,t){const n=(e>>t)-1;return n<1?e:((1<<t)+e%(1<<t)<<n)+l(n)}do{o=l(1);const e=l(2);if(!e){r=r+7&-8;let e=l(16);for(l(16);e--;)n[c++]=l(8);continue}let t,s;if(1===e)t=a(Array.from({length:288},(e,t)=>t<144?8:t<256?9:t<280?7:8)),s=a(Array(32).fill(5));else{const e=257+l(5),n=1+l(5),o=4+l(4),r=[],c=[];for(let e=0;e<o;e++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][e]]=l(3);const i=a(r);for(;c.length<e+n;){const e=i();if(e<16)c.push(e);else{const t=18===e?11+l(7):3+l(e-14);c.push(...Array(t).fill(16===e?c[c.length-1]:0))}}t=a(c.slice(0,e)),s=a(c.slice(e))}for(;;){const e=t();if(256===e)break;if(e<256)n[c++]=e;else{let t=285===e?258:3+i(e-257,2);const o=1+i(s(),1);for(;t--;)n[c]=n[c-o],c++}}}while(!o);if(c!==t)throw Error();return n}(n,t)))}(t,ASSET_SIZE),l=()=>function(e,t,n){const r=document,c=r.createElement(\"div\"),l=c.attachShadow({mode:\"open\"}),[a,i]=t;if(l.innerHTML=i,\"adoptedStyleSheets\"in l){const e=new CSSStyleSheet;e.replaceSync(a),l.adoptedStyleSheets=[e]}else{const e=r.createElement(\"style\");o?.nonce&&(e.nonce=o.nonce),e.textContent=a,l.prepend(e)}const s=e=>l.querySelector(e),d=s(\"#shareModal\"),m=s(\"#openShare\"),h=s(\".m-cp\"),u=s(\"[data-destinations]\"),f=s(\".m-slack\"),p=s(\".m-native\");function y(){const e=u.clientWidth;if(!e)return;const t=+u.dataset.limit,n=t>0,o=u.childElementCount-Number(!!u.lastElementChild?.hidden),c=parseFloat(r.defaultView.getComputedStyle(u).columnGap),l=u.dataset.labels,a=\"show\"===l||!n&&!l?165:44,i=Math.max(1,Math.min(o,n?t:o,Math.floor((e+c)/(a+c))));u.style.setProperty(\"--columns\",i),u.toggleAttribute(\"data-tight\",\"hide\"===l||!l&&(e+c)/i-c<145),u.toggleAttribute(\"data-single\",i>1&&o%i===1)}function g(e){if(e){if(n.layouts){const e=r.defaultView.matchMedia(\"(min-width: 768px)\"),t=()=>function(e,t,o){\"auto\"===t?delete u.dataset.labels:u.dataset.labels=t,d.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?d.style.removeProperty(\"--glyph-size\"):d.style.setProperty(\"--glyph-size\",o+\"px\");const c=Array.from(u.querySelectorAll(\".m-item\")),a=e>0,i=Math.max(1,a?Math.min(e,c.length):Math.ceil(c.length/-e)),s=u.contains(l.activeElement)?l.activeElement:null;if(a)u.firstElementChild?.classList.contains(\"stack\")&&u.replaceChildren(...c);else{const t=r.createDocumentFragment(),o=-e;for(let e=0;e<c.length;e+=o){const n=r.createElement(\"div\");n.className=\"stack\",n.append(...c.slice(e,e+o)),t.append(n)}u.replaceChildren(t),n.layouts&&p?.hidden&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0)}u.dataset.limit=e,d.style.setProperty(\"--limit\",(1===i?330:60+220*i)+\"px\"),d.open&&y(),s&&l.activeElement!==s&&s.focus()}(...n.layouts[e.matches?0:1]);t(),e.addEventListener(\"change\",t),d.addEventListener(\"close\",()=>e.removeEventListener(\"change\",t),{once:!0})}d.showModal(),y();const e=new ResizeObserver(y);e.observe(u),d.addEventListener(\"close\",()=>e.disconnect(),{once:!0})}else d.close()}function E(){const e=window.location.href,t=document.title;return{url:e,title:t,text:t?t+\" \"+e:e}}function w(){const e=E(),{url:t,title:o,text:r}=e,c=(e,t,n)=>{const o=new URL(t);o.search=new URLSearchParams(n).toString(),s(e).href=o.href};for(const[t,o,r]of n.links){const n={};for(const[t,o]of r)n[t]=e[o];c(\".m-\"+t,o,n)}s(\".m-ma\")&&(s(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}c.lang=e.lang,o&&r.body.contains(o)?o.before(c):r.body.append(c),m.onclick=()=>{w(),g(!0),u.scrollTop=0,s(\".modal-glass\").scrollTop=0},w();for(const e of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])u.addEventListener(e,e=>{e.target.closest(\"a.m-item\")&&w()},!0);function S(e,t,n,o){const r=t.textContent;let c;e.onclick=async()=>{const l=n(E());try{await navigator.clipboard.writeText(l)}catch{return void window.prompt(e.title||r,l)}t.textContent=o,e.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{t.textContent=r,e.removeAttribute(\"data-copied\")},2e3)}}s(\".close-mod\").onclick=()=>g(!1),d.addEventListener(\"click\",e=>{e.target===d&&g(!1)}),h&&S(h,h.lastElementChild,e=>e.url,n.done),f&&S(f,f.lastElementChild,e=>e.text,n.copied),p&&\"function\"==typeof navigator.share&&(p.hidden=!1,p.onclick=async()=>{const{title:e,url:t,text:o}=E();try{await navigator.share({title:e,text:e,url:t})}catch(e){\"AbortError\"!==e?.name&&window.prompt(n.copy,t)}}),p?.hidden&&p.parentElement!==u&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0),u.querySelector(\".m-item:not([hidden])\")||(u.hidden=!0)}(n,r,c);document.body?l():document.addEventListener(\"DOMContentLoaded\",l,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:null},o=document.currentScript,[r,i]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,i=0;function a(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function c(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+a(1)}return e[t]}}function l(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+a(n)}do{o=a(1);const t=a(2);if(!t){r=r+7&-8;let t=a(16);for(a(16);t--;)n[i++]=a(8);continue}let e,s;if(1===t)e=c(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),s=c(Array(32).fill(5));else{const t=257+a(5),n=1+a(5),o=4+a(4),r=[],i=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=a(3);const l=c(r);for(;i.length<t+n;){const t=l();if(t<16)i.push(t);else{const e=18===t?11+a(7):3+a(t-14);i.push(...Array(e).fill(16===t?i[i.length-1]:0))}}e=c(i.slice(0,t)),s=c(i.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[i++]=t;else{let e=285===t?258:3+l(t-257,2);const o=1+l(s(),1);for(;e--;)n[i]=n[i-o],i++}}}while(!o);if(i!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),a=()=>function(t,e,n){const r=document,i=r.createElement(\"div\"),a=i.attachShadow({mode:\"open\"}),[c,l]=e;if(a.innerHTML=l,\"adoptedStyleSheets\"in a){const t=new CSSStyleSheet;t.replaceSync(c),a.adoptedStyleSheets=[t]}else{const t=r.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=c,a.prepend(t)}const s=t=>a.querySelector(t),d=s(\"#shareModal\"),m=s(\"#openShare\"),h=s(\".m-cp\"),u=s(\"[data-destinations]\"),p=s(\".m-slack\"),f=s(\".m-native\");function g(){const t=u.clientWidth;if(!t)return;const e=+u.dataset.limit,n=e>0,o=u.childElementCount-Number(!!u.lastElementChild?.hidden),i=parseFloat(r.defaultView.getComputedStyle(u).columnGap),a=u.dataset.labels,c=\"show\"===a||!n&&!a?165:44,l=Math.max(1,Math.min(o,n?e:o,Math.floor((t+i)/(c+i))));u.style.setProperty(\"--columns\",l),u.toggleAttribute(\"data-tight\",\"hide\"===a||!a&&(t+i)/l-i<145),u.toggleAttribute(\"data-single\",l>1&&o%l===1)}function y(t){if(t){if(n.layouts){const t=r.defaultView.matchMedia(\"(min-width: 768px)\"),e=()=>function(t,e,o){\"auto\"===e?delete u.dataset.labels:u.dataset.labels=e,d.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?d.style.removeProperty(\"--glyph-size\"):d.style.setProperty(\"--glyph-size\",o+\"px\");const i=Array.from(u.querySelectorAll(\".m-item\")),c=t>0,l=Math.max(1,c?Math.min(t,i.length):Math.ceil(i.length/-t)),s=u.contains(a.activeElement)?a.activeElement:null;if(c)u.firstElementChild?.classList.contains(\"stack\")&&u.replaceChildren(...i);else{const e=r.createDocumentFragment(),o=-t;for(let t=0;t<i.length;t+=o){const n=r.createElement(\"div\");n.className=\"stack\",n.append(...i.slice(t,t+o)),e.append(n)}u.replaceChildren(e),n.layouts&&f?.hidden&&1===f.parentElement.childElementCount&&(f.parentElement.hidden=!0)}u.dataset.limit=t,d.style.setProperty(\"--limit\",(1===l?330:60+220*l)+\"px\"),d.open&&g(),s&&a.activeElement!==s&&s.focus()}(...n.layouts[t.matches?0:1]);e(),t.addEventListener(\"change\",e),d.addEventListener(\"close\",()=>t.removeEventListener(\"change\",e),{once:!0})}d.showModal(),g();const t=new ResizeObserver(g);t.observe(u),d.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else d.close()}function w(){const t=window.location.href,e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function E(){const t=w(),{url:e,title:o,text:r}=t,i=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),s(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];i(\".m-\"+e,o,n)}const a={url:e,description:o},c=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),n=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(n?.trim())try{const t=new URL(n,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return t.href}catch{}}}();c&&(a.media=c),i(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",a),s(\".m-ma\")&&(s(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}i.lang=t.lang,o&&r.body.contains(o)?o.before(i):r.body.append(i),m.onclick=()=>{E(),y(!0),u.scrollTop=0,s(\".modal-glass\").scrollTop=0},E();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])u.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&E()},!0);function S(t,e,n,o){const r=e.textContent;let i;t.onclick=async()=>{const a=n(w());try{await navigator.clipboard.writeText(a)}catch{return void window.prompt(t.title||r,a)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(i),i=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}s(\".close-mod\").onclick=()=>y(!1),d.addEventListener(\"click\",t=>{t.target===d&&y(!1)}),h&&S(h,h.lastElementChild,t=>t.url,n.done),p&&S(p,p.lastElementChild,t=>t.text,n.copied),f&&\"function\"==typeof navigator.share&&(f.hidden=!1,f.onclick=async()=>{const{title:t,url:e,text:o}=w();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),f?.hidden&&f.parentElement!==u&&1===f.parentElement.childElementCount&&(f.parentElement.hidden=!0),u.querySelector(\".m-item:not([hidden])\")||(u.hidden=!0)}(n,r,i);document.body?a():document.addEventListener(\"DOMContentLoaded\",a,{once:!0})}","!async function(e,t){\"use strict\";const n={lang:e.a??e[0],custom:e.x??e[23]},o=document.currentScript;function r(e,t,n){return e.replace(/\\{(url|title)\\}/g,(e,o)=>{const r=\"url\"===o?t:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(e,t){const n=e.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(t.svg.replace(/\\bcurrentColor\\b/gi,t.color)),n}const[l,a]=await async function(e,t){const n=function(e){const t=new Uint8Array(4*e.length/5);for(let n=0,o=0;n<e.length;n+=5){let r=0;for(let t=Math.min(5,e.length-n);t;){const o=e.charCodeAt(n+--t);r=85*r+o-35-(o>60)-(o>92)}for(let e=4;e--;r>>>=8)t[o++]=r}return t}(e);if(\"function\"==typeof DecompressionStream)try{const e=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(e).json()}catch{}return JSON.parse((new TextDecoder).decode(function(e,t){const n=new Uint8Array(t);let o,r=16,c=0;function l(t){const n=r>>3,o=r%8;if(r+=t,r>8*e.length)throw Error();return(e[n]|e[n+1]<<8|e[n+2]<<16)>>>o&(1<<t)-1}function a(e){const t=[];let n=1;for(let o=1;o<=15;o++)n*=2,e.forEach((e,r)=>{e===o&&(t[n++]=r)});return()=>{let e=1;for(;void 0===t[e];){if(e>=32768)throw Error();e=2*e+l(1)}return t[e]}}function i(e,t){const n=(e>>t)-1;return n<1?e:((1<<t)+e%(1<<t)<<n)+l(n)}do{o=l(1);const e=l(2);if(!e){r=r+7&-8;let e=l(16);for(l(16);e--;)n[c++]=l(8);continue}let t,s;if(1===e)t=a(Array.from({length:288},(e,t)=>t<144?8:t<256?9:t<280?7:8)),s=a(Array(32).fill(5));else{const e=257+l(5),n=1+l(5),o=4+l(4),r=[],c=[];for(let e=0;e<o;e++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][e]]=l(3);const i=a(r);for(;c.length<e+n;){const e=i();if(e<16)c.push(e);else{const t=18===e?11+l(7):3+l(e-14);c.push(...Array(t).fill(16===e?c[c.length-1]:0))}}t=a(c.slice(0,e)),s=a(c.slice(e))}for(;;){const e=t();if(256===e)break;if(e<256)n[c++]=e;else{let t=285===e?258:3+i(e-257,2);const o=1+i(s(),1);for(;t--;)n[c]=n[c-o],c++}}}while(!o);if(c!==t)throw Error();return n}(n,t)))}(t,ASSET_SIZE),i=()=>function(e,t,n){const l=document,a=l.createElement(\"div\"),i=a.attachShadow({mode:\"open\"}),[s,d]=t;if(i.innerHTML=d,\"adoptedStyleSheets\"in i){const e=new CSSStyleSheet;e.replaceSync(s),i.adoptedStyleSheets=[e]}else{const e=l.createElement(\"style\");o?.nonce&&(e.nonce=o.nonce),e.textContent=s,i.prepend(e)}const m=e=>i.querySelector(e),u=m(\"#shareModal\"),h=m(\"#openShare\"),f=m(\".m-cp\"),p=m(\"[data-destinations]\"),g=m(\".m-slack\"),y=m(\".m-native\");a.lang=e.lang;const w=new Map,E=new Map(e.custom.map(e=>[e.id,e]));for(const e of p.querySelectorAll(\"[data-service]\")){const t=E.get(e.dataset.service);e.style.setProperty(\"--stripe\",t.color),e.firstElementChild.append(c(l,t)),w.set(e,t)}function S(){const e=p.clientWidth;if(!e)return;const t=+p.dataset.limit,n=t>0,o=p.childElementCount-Number(!!p.lastElementChild?.hidden),r=parseFloat(l.defaultView.getComputedStyle(p).columnGap),c=p.dataset.labels,a=\"show\"===c||!n&&!c?165:44,i=Math.max(1,Math.min(o,n?t:o,Math.floor((e+r)/(a+r))));p.style.setProperty(\"--columns\",i),p.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(e+r)/i-r<145),p.toggleAttribute(\"data-single\",i>1&&o%i===1)}function v(e){if(e){if(n.layouts){const e=l.defaultView.matchMedia(\"(min-width: 768px)\"),t=()=>function(e,t,o){\"auto\"===t?delete p.dataset.labels:p.dataset.labels=t,u.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?u.style.removeProperty(\"--glyph-size\"):u.style.setProperty(\"--glyph-size\",o+\"px\");const r=Array.from(p.querySelectorAll(\".m-item\")),c=e>0,a=Math.max(1,c?Math.min(e,r.length):Math.ceil(r.length/-e)),s=p.contains(i.activeElement)?i.activeElement:null;if(c)p.firstElementChild?.classList.contains(\"stack\")&&p.replaceChildren(...r);else{const t=l.createDocumentFragment(),o=-e;for(let e=0;e<r.length;e+=o){const n=l.createElement(\"div\");n.className=\"stack\",n.append(...r.slice(e,e+o)),t.append(n)}p.replaceChildren(t),n.layouts&&y?.hidden&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0)}p.dataset.limit=e,u.style.setProperty(\"--limit\",(1===a?330:60+220*a)+\"px\"),u.open&&S(),s&&i.activeElement!==s&&s.focus()}(...n.layouts[e.matches?0:1]);t(),e.addEventListener(\"change\",t),u.addEventListener(\"close\",()=>e.removeEventListener(\"change\",t),{once:!0})}u.showModal(),S();const e=new ResizeObserver(S);e.observe(p),u.addEventListener(\"close\",()=>e.disconnect(),{once:!0})}else u.close()}function C(){const e=window.location.href,t=document.title;return{url:e,title:t,text:t?t+\" \"+e:e}}function b(){const e=C(),{url:t,title:o,text:c}=e;for(const[e,n]of w)e.href=r(n.template,t,o);const l=(e,t,n)=>{const o=new URL(t);o.search=new URLSearchParams(n).toString(),m(e).href=o.href};for(const[t,o,r]of n.links){const n={};for(const[t,o]of r)n[t]=e[o];l(\".m-\"+t,o,n)}m(\".m-ma\")&&(m(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&l.body.contains(o)?o.before(a):l.body.append(a),h.onclick=()=>{b(),v(!0),p.scrollTop=0,m(\".modal-glass\").scrollTop=0},b();for(const e of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])p.addEventListener(e,e=>{e.target.closest(\"a.m-item\")&&b()},!0);function x(e,t,n,o){const r=t.textContent;let c;e.onclick=async()=>{const l=n(C());try{await navigator.clipboard.writeText(l)}catch{return void window.prompt(e.title||r,l)}t.textContent=o,e.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{t.textContent=r,e.removeAttribute(\"data-copied\")},2e3)}}m(\".close-mod\").onclick=()=>v(!1),u.addEventListener(\"click\",e=>{e.target===u&&v(!1)}),f&&x(f,f.lastElementChild,e=>e.url,n.done),g&&x(g,g.lastElementChild,e=>e.text,n.copied),y&&\"function\"==typeof navigator.share&&(y.hidden=!1,y.onclick=async()=>{const{title:e,url:t,text:o}=C();try{await navigator.share({title:e,text:e,url:t})}catch(e){\"AbortError\"!==e?.name&&window.prompt(n.copy,t)}}),y?.hidden&&y.parentElement!==p&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0),p.querySelector(\".m-item:not([hidden])\")||(p.hidden=!0)}(n,l,a);document.body?i():document.addEventListener(\"DOMContentLoaded\",i,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:t.x??t[23]},o=document.currentScript;function r(t,e,n){return t.replace(/\\{(url|title)\\}/g,(t,o)=>{const r=\"url\"===o?e:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(t,e){const n=t.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(e.svg.replace(/\\bcurrentColor\\b/gi,e.color)),n}const[a,i]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function a(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function i(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+a(1)}return e[t]}}function l(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+a(n)}do{o=a(1);const t=a(2);if(!t){r=r+7&-8;let t=a(16);for(a(16);t--;)n[c++]=a(8);continue}let e,s;if(1===t)e=i(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),s=i(Array(32).fill(5));else{const t=257+a(5),n=1+a(5),o=4+a(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=a(3);const l=i(r);for(;c.length<t+n;){const t=l();if(t<16)c.push(t);else{const e=18===t?11+a(7):3+a(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=i(c.slice(0,t)),s=i(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+l(t-257,2);const o=1+l(s(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),l=()=>function(t,e,n){const a=document,i=a.createElement(\"div\"),l=i.attachShadow({mode:\"open\"}),[s,d]=e;if(l.innerHTML=d,\"adoptedStyleSheets\"in l){const t=new CSSStyleSheet;t.replaceSync(s),l.adoptedStyleSheets=[t]}else{const t=a.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=s,l.prepend(t)}const m=t=>l.querySelector(t),u=m(\"#shareModal\"),p=m(\"#openShare\"),h=m(\".m-cp\"),f=m(\"[data-destinations]\"),g=m(\".m-slack\"),y=m(\".m-native\");i.lang=t.lang;const w=new Map,E=new Map(t.custom.map(t=>[t.id,t]));for(const t of f.querySelectorAll(\"[data-service]\")){const e=E.get(t.dataset.service);t.style.setProperty(\"--stripe\",e.color),t.firstElementChild.append(c(a,e)),w.set(t,e)}function S(){const t=f.clientWidth;if(!t)return;const e=+f.dataset.limit,n=e>0,o=f.childElementCount-Number(!!f.lastElementChild?.hidden),r=parseFloat(a.defaultView.getComputedStyle(f).columnGap),c=f.dataset.labels,i=\"show\"===c||!n&&!c?165:44,l=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(i+r))));f.style.setProperty(\"--columns\",l),f.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+r)/l-r<145),f.toggleAttribute(\"data-single\",l>1&&o%l===1)}function v(t){if(t){if(n.layouts){const t=a.defaultView.matchMedia(\"(min-width: 768px)\"),e=()=>function(t,e,o){\"auto\"===e?delete f.dataset.labels:f.dataset.labels=e,u.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?u.style.removeProperty(\"--glyph-size\"):u.style.setProperty(\"--glyph-size\",o+\"px\");const r=Array.from(f.querySelectorAll(\".m-item\")),c=t>0,i=Math.max(1,c?Math.min(t,r.length):Math.ceil(r.length/-t)),s=f.contains(l.activeElement)?l.activeElement:null;if(c)f.firstElementChild?.classList.contains(\"stack\")&&f.replaceChildren(...r);else{const e=a.createDocumentFragment(),o=-t;for(let t=0;t<r.length;t+=o){const n=a.createElement(\"div\");n.className=\"stack\",n.append(...r.slice(t,t+o)),e.append(n)}f.replaceChildren(e),n.layouts&&y?.hidden&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0)}f.dataset.limit=t,u.style.setProperty(\"--limit\",(1===i?330:60+220*i)+\"px\"),u.open&&S(),s&&l.activeElement!==s&&s.focus()}(...n.layouts[t.matches?0:1]);e(),t.addEventListener(\"change\",e),u.addEventListener(\"close\",()=>t.removeEventListener(\"change\",e),{once:!0})}u.showModal(),S();const t=new ResizeObserver(S);t.observe(f),u.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else u.close()}function b(){const t=window.location.href,e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function C(){const t=b(),{url:e,title:o,text:c}=t;for(const[t,n]of w)t.href=r(n.template,e,o);const a=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),m(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];a(\".m-\"+e,o,n)}const i={url:e,description:o},l=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),n=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(n?.trim())try{const t=new URL(n,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return t.href}catch{}}}();l&&(i.media=l),a(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",i),m(\".m-ma\")&&(m(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&a.body.contains(o)?o.before(i):a.body.append(i),p.onclick=()=>{C(),v(!0),f.scrollTop=0,m(\".modal-glass\").scrollTop=0},C();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])f.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&C()},!0);function x(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const a=n(b());try{await navigator.clipboard.writeText(a)}catch{return void window.prompt(t.title||r,a)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}m(\".close-mod\").onclick=()=>v(!1),u.addEventListener(\"click\",t=>{t.target===u&&v(!1)}),h&&x(h,h.lastElementChild,t=>t.url,n.done),g&&x(g,g.lastElementChild,t=>t.text,n.copied),y&&\"function\"==typeof navigator.share&&(y.hidden=!1,y.onclick=async()=>{const{title:t,url:e,text:o}=b();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),y?.hidden&&y.parentElement!==f&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0),f.querySelector(\".m-item:not([hidden])\")||(f.hidden=!0)}(n,a,i);document.body?l():document.addEventListener(\"DOMContentLoaded\",l,{once:!0})}","!async function(e,t){\"use strict\";const n={lang:e.a??e[0],custom:null},o=document.currentScript;const[i,r]=await async function(e,t){const n=function(e){const t=new Uint8Array(4*e.length/5);for(let n=0,o=0;n<e.length;n+=5){let i=0;for(let t=Math.min(5,e.length-n);t;){const o=e.charCodeAt(n+--t);i=85*i+o-35-(o>60)-(o>92)}for(let e=4;e--;i>>>=8)t[o++]=i}return t}(e);if(\"function\"==typeof DecompressionStream)try{const e=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(e).json()}catch{}return JSON.parse((new TextDecoder).decode(function(e,t){const n=new Uint8Array(t);let o,i=16,r=0;function c(t){const n=i>>3,o=i%8;if(i+=t,i>8*e.length)throw Error();return(e[n]|e[n+1]<<8|e[n+2]<<16)>>>o&(1<<t)-1}function s(e){const t=[];let n=1;for(let o=1;o<=15;o++)n*=2,e.forEach((e,i)=>{e===o&&(t[n++]=i)});return()=>{let e=1;for(;void 0===t[e];){if(e>=32768)throw Error();e=2*e+c(1)}return t[e]}}function l(e,t){const n=(e>>t)-1;return n<1?e:((1<<t)+e%(1<<t)<<n)+c(n)}do{o=c(1);const e=c(2);if(!e){i=i+7&-8;let e=c(16);for(c(16);e--;)n[r++]=c(8);continue}let t,a;if(1===e)t=s(Array.from({length:288},(e,t)=>t<144?8:t<256?9:t<280?7:8)),a=s(Array(32).fill(5));else{const e=257+c(5),n=1+c(5),o=4+c(4),i=[],r=[];for(let e=0;e<o;e++)i[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][e]]=c(3);const l=s(i);for(;r.length<e+n;){const e=l();if(e<16)r.push(e);else{const t=18===e?11+c(7):3+c(e-14);r.push(...Array(t).fill(16===e?r[r.length-1]:0))}}t=s(r.slice(0,e)),a=s(r.slice(e))}for(;;){const e=t();if(256===e)break;if(e<256)n[r++]=e;else{let t=285===e?258:3+l(e-257,2);const o=1+l(a(),1);for(;t--;)n[r]=n[r-o],r++}}}while(!o);if(r!==t)throw Error();return n}(n,t)))}(t,ASSET_SIZE),c=()=>function(e,t,n){const i=document,r=i.createElement(\"div\"),c=r.attachShadow({mode:\"open\"}),[s,l]=t;if(c.innerHTML=l,\"adoptedStyleSheets\"in c){const e=new CSSStyleSheet;e.replaceSync(s),c.adoptedStyleSheets=[e]}else{const e=i.createElement(\"style\");o?.nonce&&(e.nonce=o.nonce),e.textContent=s,c.prepend(e)}const a=e=>c.querySelector(e),d=a(\"#shareModal\"),h=a(\"#openShare\"),m=a(\".m-cp\"),u=a(\"[data-destinations]\"),f=a(\".m-slack\"),p=a(\".m-native\");function y(){const e=u.clientWidth;if(!e)return;const t=+u.dataset.limit,n=t>0,o=u.childElementCount-Number(!!u.lastElementChild?.hidden),r=parseFloat(i.defaultView.getComputedStyle(u).columnGap),c=u.dataset.labels,s=\"show\"===c||!n&&!c?165:44,l=Math.max(1,Math.min(o,n?t:o,Math.floor((e+r)/(s+r))));u.style.setProperty(\"--columns\",l),u.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(e+r)/l-r<145),u.toggleAttribute(\"data-single\",l>1&&o%l===1)}function g(e){if(e){if(n.layouts){const e=i.defaultView.matchMedia(\"(min-width: 768px)\"),t=()=>function(e,t,o){\"auto\"===t?delete u.dataset.labels:u.dataset.labels=t,d.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?d.style.removeProperty(\"--glyph-size\"):d.style.setProperty(\"--glyph-size\",o+\"px\");const r=Array.from(u.querySelectorAll(\".m-item\")),s=e>0,l=Math.max(1,s?Math.min(e,r.length):Math.ceil(r.length/-e)),a=u.contains(c.activeElement)?c.activeElement:null;if(s)u.firstElementChild?.classList.contains(\"stack\")&&u.replaceChildren(...r);else{const t=i.createDocumentFragment(),o=-e;for(let e=0;e<r.length;e+=o){const n=i.createElement(\"div\");n.className=\"stack\",n.append(...r.slice(e,e+o)),t.append(n)}u.replaceChildren(t),n.layouts&&p?.hidden&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0)}u.dataset.limit=e,d.style.setProperty(\"--limit\",(1===l?330:60+220*l)+\"px\"),d.open&&y(),a&&c.activeElement!==a&&a.focus()}(...n.layouts[e.matches?0:1]);t(),e.addEventListener(\"change\",t),d.addEventListener(\"close\",()=>e.removeEventListener(\"change\",t),{once:!0})}d.showModal(),y();const e=new ResizeObserver(y);e.observe(u),d.addEventListener(\"close\",()=>e.disconnect(),{once:!0})}else d.close()}function w(){const e=function(e,t){if(!t)return e;const n=e.indexOf(\"#\"),o=n<0||4&t?\"\":e.slice(n),i=n<0?e:e.slice(0,n),r=i.indexOf(\"?\");if(r<0||!(11&t))return i+o;const c=8&t?[]:i.slice(r+1).split(\"&\").filter(e=>{const n=new URLSearchParams(e).keys().next().value||\"\";return!(1&t&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&t&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return i.slice(0,r)+(c.length?\"?\"+c.join(\"&\"):\"\")+o}(window.location.href,n.filters),t=document.title;return{url:e,title:t,text:t?t+\" \"+e:e}}function E(){const e=w(),{url:t,title:o,text:i}=e,r=(e,t,n)=>{const o=new URL(t);o.search=new URLSearchParams(n).toString(),a(e).href=o.href};for(const[t,o,i]of n.links){const n={};for(const[t,o]of i)n[t]=e[o];r(\".m-\"+t,o,n)}a(\".m-ma\")&&(a(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(i))}r.lang=e.lang,o&&i.body.contains(o)?o.before(r):i.body.append(r),h.onclick=()=>{E(),g(!0),u.scrollTop=0,a(\".modal-glass\").scrollTop=0},E();for(const e of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])u.addEventListener(e,e=>{e.target.closest(\"a.m-item\")&&E()},!0);function S(e,t,n,o){const i=t.textContent;let r;e.onclick=async()=>{const c=n(w());try{await navigator.clipboard.writeText(c)}catch{return void window.prompt(e.title||i,c)}t.textContent=o,e.setAttribute(\"data-copied\",\"\"),clearTimeout(r),r=setTimeout(()=>{t.textContent=i,e.removeAttribute(\"data-copied\")},2e3)}}a(\".close-mod\").onclick=()=>g(!1),d.addEventListener(\"click\",e=>{e.target===d&&g(!1)}),m&&S(m,m.lastElementChild,e=>e.url,n.done),f&&S(f,f.lastElementChild,e=>e.text,n.copied),p&&\"function\"==typeof navigator.share&&(p.hidden=!1,p.onclick=async()=>{const{title:e,url:t,text:o}=w();try{await navigator.share({title:e,text:e,url:t})}catch(e){\"AbortError\"!==e?.name&&window.prompt(n.copy,t)}}),p?.hidden&&p.parentElement!==u&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0),u.querySelector(\".m-item:not([hidden])\")||(u.hidden=!0)}(n,i,r);document.body?c():document.addEventListener(\"DOMContentLoaded\",c,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:null},o=document.currentScript;function i(t,e){if(!e)return t;const n=t.indexOf(\"#\"),o=n<0||4&e?\"\":t.slice(n),i=n<0?t:t.slice(0,n),r=i.indexOf(\"?\");if(r<0||!(11&e))return i+o;const c=8&e?[]:i.slice(r+1).split(\"&\").filter(t=>{const n=new URLSearchParams(t).keys().next().value||\"\";return!(1&e&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&e&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return i.slice(0,r)+(c.length?\"?\"+c.join(\"&\"):\"\")+o}const[r,c]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let i=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);i=85*i+o-35-(o>60)-(o>92)}for(let t=4;t--;i>>>=8)e[o++]=i}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,i=16,r=0;function c(e){const n=i>>3,o=i%8;if(i+=e,i>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function a(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,i)=>{t===o&&(e[n++]=i)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+c(1)}return e[t]}}function s(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+c(n)}do{o=c(1);const t=c(2);if(!t){i=i+7&-8;let t=c(16);for(c(16);t--;)n[r++]=c(8);continue}let e,l;if(1===t)e=a(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=a(Array(32).fill(5));else{const t=257+c(5),n=1+c(5),o=4+c(4),i=[],r=[];for(let t=0;t<o;t++)i[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=c(3);const s=a(i);for(;r.length<t+n;){const t=s();if(t<16)r.push(t);else{const e=18===t?11+c(7):3+c(t-14);r.push(...Array(e).fill(16===t?r[r.length-1]:0))}}e=a(r.slice(0,t)),l=a(r.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[r++]=t;else{let e=285===t?258:3+s(t-257,2);const o=1+s(l(),1);for(;e--;)n[r]=n[r-o],r++}}}while(!o);if(r!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),a=()=>function(t,e,n){const r=document,c=r.createElement(\"div\"),a=c.attachShadow({mode:\"open\"}),[s,l]=e;if(a.innerHTML=l,\"adoptedStyleSheets\"in a){const t=new CSSStyleSheet;t.replaceSync(s),a.adoptedStyleSheets=[t]}else{const t=r.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=s,a.prepend(t)}const d=t=>a.querySelector(t),m=d(\"#shareModal\"),u=d(\"#openShare\"),h=d(\".m-cp\"),f=d(\"[data-destinations]\"),p=d(\".m-slack\"),g=d(\".m-native\");function y(){const t=f.clientWidth;if(!t)return;const e=+f.dataset.limit,n=e>0,o=f.childElementCount-Number(!!f.lastElementChild?.hidden),i=parseFloat(r.defaultView.getComputedStyle(f).columnGap),c=f.dataset.labels,a=\"show\"===c||!n&&!c?165:44,s=Math.max(1,Math.min(o,n?e:o,Math.floor((t+i)/(a+i))));f.style.setProperty(\"--columns\",s),f.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+i)/s-i<145),f.toggleAttribute(\"data-single\",s>1&&o%s===1)}function w(t){if(t){if(n.layouts){const t=r.defaultView.matchMedia(\"(min-width: 768px)\"),e=()=>function(t,e,o){\"auto\"===e?delete f.dataset.labels:f.dataset.labels=e,m.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?m.style.removeProperty(\"--glyph-size\"):m.style.setProperty(\"--glyph-size\",o+\"px\");const i=Array.from(f.querySelectorAll(\".m-item\")),c=t>0,s=Math.max(1,c?Math.min(t,i.length):Math.ceil(i.length/-t)),l=f.contains(a.activeElement)?a.activeElement:null;if(c)f.firstElementChild?.classList.contains(\"stack\")&&f.replaceChildren(...i);else{const e=r.createDocumentFragment(),o=-t;for(let t=0;t<i.length;t+=o){const n=r.createElement(\"div\");n.className=\"stack\",n.append(...i.slice(t,t+o)),e.append(n)}f.replaceChildren(e),n.layouts&&g?.hidden&&1===g.parentElement.childElementCount&&(g.parentElement.hidden=!0)}f.dataset.limit=t,m.style.setProperty(\"--limit\",(1===s?330:60+220*s)+\"px\"),m.open&&y(),l&&a.activeElement!==l&&l.focus()}(...n.layouts[t.matches?0:1]);e(),t.addEventListener(\"change\",e),m.addEventListener(\"close\",()=>t.removeEventListener(\"change\",e),{once:!0})}m.showModal(),y();const t=new ResizeObserver(y);t.observe(f),m.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else m.close()}function E(){const t=i(window.location.href,n.filters),e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function S(){const t=E(),{url:e,title:o,text:r}=t,c=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),d(t).href=o.href};for(const[e,o,i]of n.links){const n={};for(const[e,o]of i)n[e]=t[o];c(\".m-\"+e,o,n)}const a={url:e,description:o},s=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),o=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(o?.trim())try{const t=new URL(o,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return i(t.href,n.filters)}catch{}}}();s&&(a.media=s),c(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",a),d(\".m-ma\")&&(d(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}c.lang=t.lang,o&&r.body.contains(o)?o.before(c):r.body.append(c),u.onclick=()=>{S(),w(!0),f.scrollTop=0,d(\".modal-glass\").scrollTop=0},S();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])f.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&S()},!0);function b(t,e,n,o){const i=e.textContent;let r;t.onclick=async()=>{const c=n(E());try{await navigator.clipboard.writeText(c)}catch{return void window.prompt(t.title||i,c)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(r),r=setTimeout(()=>{e.textContent=i,t.removeAttribute(\"data-copied\")},2e3)}}d(\".close-mod\").onclick=()=>w(!1),m.addEventListener(\"click\",t=>{t.target===m&&w(!1)}),h&&b(h,h.lastElementChild,t=>t.url,n.done),p&&b(p,p.lastElementChild,t=>t.text,n.copied),g&&\"function\"==typeof navigator.share&&(g.hidden=!1,g.onclick=async()=>{const{title:t,url:e,text:o}=E();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),g?.hidden&&g.parentElement!==f&&1===g.parentElement.childElementCount&&(g.parentElement.hidden=!0),f.querySelector(\".m-item:not([hidden])\")||(f.hidden=!0)}(n,r,c);document.body?a():document.addEventListener(\"DOMContentLoaded\",a,{once:!0})}","!async function(e,t){\"use strict\";const n={lang:e.a??e[0],custom:e.x??e[23]},o=document.currentScript;function r(e,t,n){return e.replace(/\\{(url|title)\\}/g,(e,o)=>{const r=\"url\"===o?t:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(e,t){const n=e.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(t.svg.replace(/\\bcurrentColor\\b/gi,t.color)),n}const[i,s]=await async function(e,t){const n=function(e){const t=new Uint8Array(4*e.length/5);for(let n=0,o=0;n<e.length;n+=5){let r=0;for(let t=Math.min(5,e.length-n);t;){const o=e.charCodeAt(n+--t);r=85*r+o-35-(o>60)-(o>92)}for(let e=4;e--;r>>>=8)t[o++]=r}return t}(e);if(\"function\"==typeof DecompressionStream)try{const e=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(e).json()}catch{}return JSON.parse((new TextDecoder).decode(function(e,t){const n=new Uint8Array(t);let o,r=16,c=0;function i(t){const n=r>>3,o=r%8;if(r+=t,r>8*e.length)throw Error();return(e[n]|e[n+1]<<8|e[n+2]<<16)>>>o&(1<<t)-1}function s(e){const t=[];let n=1;for(let o=1;o<=15;o++)n*=2,e.forEach((e,r)=>{e===o&&(t[n++]=r)});return()=>{let e=1;for(;void 0===t[e];){if(e>=32768)throw Error();e=2*e+i(1)}return t[e]}}function l(e,t){const n=(e>>t)-1;return n<1?e:((1<<t)+e%(1<<t)<<n)+i(n)}do{o=i(1);const e=i(2);if(!e){r=r+7&-8;let e=i(16);for(i(16);e--;)n[c++]=i(8);continue}let t,a;if(1===e)t=s(Array.from({length:288},(e,t)=>t<144?8:t<256?9:t<280?7:8)),a=s(Array(32).fill(5));else{const e=257+i(5),n=1+i(5),o=4+i(4),r=[],c=[];for(let e=0;e<o;e++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][e]]=i(3);const l=s(r);for(;c.length<e+n;){const e=l();if(e<16)c.push(e);else{const t=18===e?11+i(7):3+i(e-14);c.push(...Array(t).fill(16===e?c[c.length-1]:0))}}t=s(c.slice(0,e)),a=s(c.slice(e))}for(;;){const e=t();if(256===e)break;if(e<256)n[c++]=e;else{let t=285===e?258:3+l(e-257,2);const o=1+l(a(),1);for(;t--;)n[c]=n[c-o],c++}}}while(!o);if(c!==t)throw Error();return n}(n,t)))}(t,ASSET_SIZE),l=()=>function(e,t,n){const i=document,s=i.createElement(\"div\"),l=s.attachShadow({mode:\"open\"}),[a,d]=t;if(l.innerHTML=d,\"adoptedStyleSheets\"in l){const e=new CSSStyleSheet;e.replaceSync(a),l.adoptedStyleSheets=[e]}else{const e=i.createElement(\"style\");o?.nonce&&(e.nonce=o.nonce),e.textContent=a,l.prepend(e)}const m=e=>l.querySelector(e),u=m(\"#shareModal\"),h=m(\"#openShare\"),f=m(\".m-cp\"),p=m(\"[data-destinations]\"),g=m(\".m-slack\"),y=m(\".m-native\");s.lang=e.lang;const w=new Map,E=new Map(e.custom.map(e=>[e.id,e]));for(const e of p.querySelectorAll(\"[data-service]\")){const t=E.get(e.dataset.service);e.style.setProperty(\"--stripe\",t.color),e.firstElementChild.append(c(i,t)),w.set(e,t)}function S(){const e=p.clientWidth;if(!e)return;const t=+p.dataset.limit,n=t>0,o=p.childElementCount-Number(!!p.lastElementChild?.hidden),r=parseFloat(i.defaultView.getComputedStyle(p).columnGap),c=p.dataset.labels,s=\"show\"===c||!n&&!c?165:44,l=Math.max(1,Math.min(o,n?t:o,Math.floor((e+r)/(s+r))));p.style.setProperty(\"--columns\",l),p.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(e+r)/l-r<145),p.toggleAttribute(\"data-single\",l>1&&o%l===1)}function v(e){if(e){if(n.layouts){const e=i.defaultView.matchMedia(\"(min-width: 768px)\"),t=()=>function(e,t,o){\"auto\"===t?delete p.dataset.labels:p.dataset.labels=t,u.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?u.style.removeProperty(\"--glyph-size\"):u.style.setProperty(\"--glyph-size\",o+\"px\");const r=Array.from(p.querySelectorAll(\".m-item\")),c=e>0,s=Math.max(1,c?Math.min(e,r.length):Math.ceil(r.length/-e)),a=p.contains(l.activeElement)?l.activeElement:null;if(c)p.firstElementChild?.classList.contains(\"stack\")&&p.replaceChildren(...r);else{const t=i.createDocumentFragment(),o=-e;for(let e=0;e<r.length;e+=o){const n=i.createElement(\"div\");n.className=\"stack\",n.append(...r.slice(e,e+o)),t.append(n)}p.replaceChildren(t),n.layouts&&y?.hidden&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0)}p.dataset.limit=e,u.style.setProperty(\"--limit\",(1===s?330:60+220*s)+\"px\"),u.open&&S(),a&&l.activeElement!==a&&a.focus()}(...n.layouts[e.matches?0:1]);t(),e.addEventListener(\"change\",t),u.addEventListener(\"close\",()=>e.removeEventListener(\"change\",t),{once:!0})}u.showModal(),S();const e=new ResizeObserver(S);e.observe(p),u.addEventListener(\"close\",()=>e.disconnect(),{once:!0})}else u.close()}function b(){const e=function(e,t){if(!t)return e;const n=e.indexOf(\"#\"),o=n<0||4&t?\"\":e.slice(n),r=n<0?e:e.slice(0,n),c=r.indexOf(\"?\");if(c<0||!(11&t))return r+o;const i=8&t?[]:r.slice(c+1).split(\"&\").filter(e=>{const n=new URLSearchParams(e).keys().next().value||\"\";return!(1&t&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&t&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,c)+(i.length?\"?\"+i.join(\"&\"):\"\")+o}(window.location.href,n.filters),t=document.title;return{url:e,title:t,text:t?t+\" \"+e:e}}function x(){const e=b(),{url:t,title:o,text:c}=e;for(const[e,n]of w)e.href=r(n.template,t,o);const i=(e,t,n)=>{const o=new URL(t);o.search=new URLSearchParams(n).toString(),m(e).href=o.href};for(const[t,o,r]of n.links){const n={};for(const[t,o]of r)n[t]=e[o];i(\".m-\"+t,o,n)}m(\".m-ma\")&&(m(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&i.body.contains(o)?o.before(s):i.body.append(s),h.onclick=()=>{x(),v(!0),p.scrollTop=0,m(\".modal-glass\").scrollTop=0},x();for(const e of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])p.addEventListener(e,e=>{e.target.closest(\"a.m-item\")&&x()},!0);function C(e,t,n,o){const r=t.textContent;let c;e.onclick=async()=>{const i=n(b());try{await navigator.clipboard.writeText(i)}catch{return void window.prompt(e.title||r,i)}t.textContent=o,e.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{t.textContent=r,e.removeAttribute(\"data-copied\")},2e3)}}m(\".close-mod\").onclick=()=>v(!1),u.addEventListener(\"click\",e=>{e.target===u&&v(!1)}),f&&C(f,f.lastElementChild,e=>e.url,n.done),g&&C(g,g.lastElementChild,e=>e.text,n.copied),y&&\"function\"==typeof navigator.share&&(y.hidden=!1,y.onclick=async()=>{const{title:e,url:t,text:o}=b();try{await navigator.share({title:e,text:e,url:t})}catch(e){\"AbortError\"!==e?.name&&window.prompt(n.copy,t)}}),y?.hidden&&y.parentElement!==p&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0),p.querySelector(\".m-item:not([hidden])\")||(p.hidden=!0)}(n,i,s);document.body?l():document.addEventListener(\"DOMContentLoaded\",l,{once:!0})}","!async function(e,t){\"use strict\";const n={lang:e.a??e[0],custom:e.x??e[23]},o=document.currentScript;function r(e,t,n){return e.replace(/\\{(url|title)\\}/g,(e,o)=>{const r=\"url\"===o?t:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function i(e,t){const n=e.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(t.svg.replace(/\\bcurrentColor\\b/gi,t.color)),n}function c(e,t){if(!t)return e;const n=e.indexOf(\"#\"),o=n<0||4&t?\"\":e.slice(n),r=n<0?e:e.slice(0,n),i=r.indexOf(\"?\");if(i<0||!(11&t))return r+o;const c=8&t?[]:r.slice(i+1).split(\"&\").filter(e=>{const n=new URLSearchParams(e).keys().next().value||\"\";return!(1&t&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&t&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,i)+(c.length?\"?\"+c.join(\"&\"):\"\")+o}const[a,s]=await async function(e,t){const n=function(e){const t=new Uint8Array(4*e.length/5);for(let n=0,o=0;n<e.length;n+=5){let r=0;for(let t=Math.min(5,e.length-n);t;){const o=e.charCodeAt(n+--t);r=85*r+o-35-(o>60)-(o>92)}for(let e=4;e--;r>>>=8)t[o++]=r}return t}(e);if(\"function\"==typeof DecompressionStream)try{const e=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(e).json()}catch{}return JSON.parse((new TextDecoder).decode(function(e,t){const n=new Uint8Array(t);let o,r=16,i=0;function c(t){const n=r>>3,o=r%8;if(r+=t,r>8*e.length)throw Error();return(e[n]|e[n+1]<<8|e[n+2]<<16)>>>o&(1<<t)-1}function a(e){const t=[];let n=1;for(let o=1;o<=15;o++)n*=2,e.forEach((e,r)=>{e===o&&(t[n++]=r)});return()=>{let e=1;for(;void 0===t[e];){if(e>=32768)throw Error();e=2*e+c(1)}return t[e]}}function s(e,t){const n=(e>>t)-1;return n<1?e:((1<<t)+e%(1<<t)<<n)+c(n)}do{o=c(1);const e=c(2);if(!e){r=r+7&-8;let e=c(16);for(c(16);e--;)n[i++]=c(8);continue}let t,l;if(1===e)t=a(Array.from({length:288},(e,t)=>t<144?8:t<256?9:t<280?7:8)),l=a(Array(32).fill(5));else{const e=257+c(5),n=1+c(5),o=4+c(4),r=[],i=[];for(let e=0;e<o;e++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][e]]=c(3);const s=a(r);for(;i.length<e+n;){const e=s();if(e<16)i.push(e);else{const t=18===e?11+c(7):3+c(e-14);i.push(...Array(t).fill(16===e?i[i.length-1]:0))}}t=a(i.slice(0,e)),l=a(i.slice(e))}for(;;){const e=t();if(256===e)break;if(e<256)n[i++]=e;else{let t=285===e?258:3+s(e-257,2);const o=1+s(l(),1);for(;t--;)n[i]=n[i-o],i++}}}while(!o);if(i!==t)throw Error();return n}(n,t)))}(t,ASSET_SIZE),l=()=>function(e,t,n){const a=document,s=a.createElement(\"div\"),l=s.attachShadow({mode:\"open\"}),[d,m]=t;if(l.innerHTML=m,\"adoptedStyleSheets\"in l){const e=new CSSStyleSheet;e.replaceSync(d),l.adoptedStyleSheets=[e]}else{const e=a.createElement(\"style\");o?.nonce&&(e.nonce=o.nonce),e.textContent=d,l.prepend(e)}const u=e=>l.querySelector(e),h=u(\"#shareModal\"),p=u(\"#openShare\"),f=u(\".m-cp\"),g=u(\"[data-destinations]\"),y=u(\".m-slack\"),w=u(\".m-native\");s.lang=e.lang;const E=new Map,S=new Map(e.custom.map(e=>[e.id,e]));for(const e of g.querySelectorAll(\"[data-service]\")){const t=S.get(e.dataset.service);e.style.setProperty(\"--stripe\",t.color),e.firstElementChild.append(i(a,t)),E.set(e,t)}function v(){const e=g.clientWidth;if(!e)return;const t=+g.dataset.limit,n=t>0,o=g.childElementCount-Number(!!g.lastElementChild?.hidden),r=parseFloat(a.defaultView.getComputedStyle(g).columnGap),i=g.dataset.labels,c=\"show\"===i||!n&&!i?165:44,s=Math.max(1,Math.min(o,n?t:o,Math.floor((e+r)/(c+r))));g.style.setProperty(\"--columns\",s),g.toggleAttribute(\"data-tight\",\"hide\"===i||!i&&(e+r)/s-r<145),g.toggleAttribute(\"data-single\",s>1&&o%s===1)}function b(e){if(e){if(n.layouts){const e=a.defaultView.matchMedia(\"(min-width: 768px)\"),t=()=>function(e,t,o){\"auto\"===t?delete g.dataset.labels:g.dataset.labels=t,h.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?h.style.removeProperty(\"--glyph-size\"):h.style.setProperty(\"--glyph-size\",o+\"px\");const r=Array.from(g.querySelectorAll(\".m-item\")),i=e>0,c=Math.max(1,i?Math.min(e,r.length):Math.ceil(r.length/-e)),s=g.contains(l.activeElement)?l.activeElement:null;if(i)g.firstElementChild?.classList.contains(\"stack\")&&g.replaceChildren(...r);else{const t=a.createDocumentFragment(),o=-e;for(let e=0;e<r.length;e+=o){const n=a.createElement(\"div\");n.className=\"stack\",n.append(...r.slice(e,e+o)),t.append(n)}g.replaceChildren(t),n.layouts&&w?.hidden&&1===w.parentElement.childElementCount&&(w.parentElement.hidden=!0)}g.dataset.limit=e,h.style.setProperty(\"--limit\",(1===c?330:60+220*c)+\"px\"),h.open&&v(),s&&l.activeElement!==s&&s.focus()}(...n.layouts[e.matches?0:1]);t(),e.addEventListener(\"change\",t),h.addEventListener(\"close\",()=>e.removeEventListener(\"change\",t),{once:!0})}h.showModal(),v();const e=new ResizeObserver(v);e.observe(g),h.addEventListener(\"close\",()=>e.disconnect(),{once:!0})}else h.close()}function x(){const e=c(window.location.href,n.filters),t=document.title;return{url:e,title:t,text:t?t+\" \"+e:e}}function C(){const e=x(),{url:t,title:o,text:i}=e;for(const[e,n]of E)e.href=r(n.template,t,o);const a=(e,t,n)=>{const o=new URL(t);o.search=new URLSearchParams(n).toString(),u(e).href=o.href};for(const[t,o,r]of n.links){const n={};for(const[t,o]of r)n[t]=e[o];a(\".m-\"+t,o,n)}const s={url:t,description:o},l=function(){for(const e of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const t=document.querySelector(e),o=t?.content||t?.href||t?.dataset.pinMedia||t?.currentSrc||t?.getAttribute(\"src\");if(o?.trim())try{const e=new URL(o,document.baseURI);if(\"https:\"===e.protocol||\"http:\"===e.protocol)return c(e.href,n.filters)}catch{}}}();l&&(s.media=l),a(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",s),u(\".m-ma\")&&(u(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(i))}o&&a.body.contains(o)?o.before(s):a.body.append(s),p.onclick=()=>{C(),b(!0),g.scrollTop=0,u(\".modal-glass\").scrollTop=0},C();for(const e of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])g.addEventListener(e,e=>{e.target.closest(\"a.m-item\")&&C()},!0);function k(e,t,n,o){const r=t.textContent;let i;e.onclick=async()=>{const c=n(x());try{await navigator.clipboard.writeText(c)}catch{return void window.prompt(e.title||r,c)}t.textContent=o,e.setAttribute(\"data-copied\",\"\"),clearTimeout(i),i=setTimeout(()=>{t.textContent=r,e.removeAttribute(\"data-copied\")},2e3)}}u(\".close-mod\").onclick=()=>b(!1),h.addEventListener(\"click\",e=>{e.target===h&&b(!1)}),f&&k(f,f.lastElementChild,e=>e.url,n.done),y&&k(y,y.lastElementChild,e=>e.text,n.copied),w&&\"function\"==typeof navigator.share&&(w.hidden=!1,w.onclick=async()=>{const{title:e,url:t,text:o}=x();try{await navigator.share({title:e,text:e,url:t})}catch(e){\"AbortError\"!==e?.name&&window.prompt(n.copy,t)}}),w?.hidden&&w.parentElement!==g&&1===w.parentElement.childElementCount&&(w.parentElement.hidden=!0),g.querySelector(\".m-item:not([hidden])\")||(g.hidden=!0)}(n,a,s);document.body?l():document.addEventListener(\"DOMContentLoaded\",l,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:null},o=document.currentScript,[r,c]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function s(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function a(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+s(1)}return e[t]}}function i(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+s(n)}do{o=s(1);const t=s(2);if(!t){r=r+7&-8;let t=s(16);for(s(16);t--;)n[c++]=s(8);continue}let e,l;if(1===t)e=a(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=a(Array(32).fill(5));else{const t=257+s(5),n=1+s(5),o=4+s(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=s(3);const i=a(r);for(;c.length<t+n;){const t=i();if(t<16)c.push(t);else{const e=18===t?11+s(7):3+s(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=a(c.slice(0,t)),l=a(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+i(t-257,2);const o=1+i(l(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),s=()=>function(t,e,n){const r=document,c=r.createElement(\"div\"),s=c.attachShadow({mode:\"open\"}),[a,i]=e;if(s.innerHTML=i,\"adoptedStyleSheets\"in s){const t=new CSSStyleSheet;t.replaceSync(a),s.adoptedStyleSheets=[t]}else{const t=r.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=a,s.prepend(t)}const l=t=>s.querySelector(t),d=l(\"#shareModal\"),h=l(\"#openShare\"),u=l(\".m-cp\"),f=l(\"[data-destinations]\"),m=l(\".m-slack\"),p=l(\".m-native\");function g(){const t=f.clientWidth;if(!t)return;const e=+f.dataset.limit,n=e>0,o=f.childElementCount-Number(!!f.lastElementChild?.hidden),c=parseFloat(r.defaultView.getComputedStyle(f).columnGap),s=f.dataset.labels,a=\"show\"===s||!n&&!s?165:44,i=Math.max(1,Math.min(o,n?e:o,Math.floor((t+c)/(a+c))));f.style.setProperty(\"--columns\",i),f.toggleAttribute(\"data-tight\",\"hide\"===s||!s&&(t+c)/i-c<145),f.toggleAttribute(\"data-single\",i>1&&o%i===1)}function w(t){if(t){d.showModal(),g();const t=new ResizeObserver(g);t.observe(f),d.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else d.close()}function y(){const t=window.location.href,e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function S(){const t=y(),{url:e,title:o,text:r}=t,c=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),l(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];c(\".m-\"+e,o,n)}l(\".m-ma\")&&(l(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}c.lang=t.lang,o&&r.body.contains(o)?o.before(c):r.body.append(c),function(t){const e=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let e=t.parentElement;e;e=e.parentElement)o.push(e);let r;const c=new MutationObserver(s);function s(){if(!t.isConnected)return c.disconnect(),void e.removeEventListener(\"change\",s);const a=function(){for(const t of o)for(const e of[t.dataset.theme,t.dataset.bsTheme,t.dataset.colorScheme,...t.classList]){const t=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];if(t)return t.toLowerCase()}const t=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===t||\"light\"===t?t:e.matches?\"dark\":\"light\"}();a!==r&&(r=a,(t=>{for(const[e,o]of n.changes){const n=l('[data-swap=\"'+e+'\"]');for(const e of o){const o=e[0],r=e[\"dark\"===t?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}d.open&&g()})(a))}for(const t of o)c.observe(t,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});e.addEventListener(\"change\",s),s()}(c),h.onclick=()=>{S(),w(!0),f.scrollTop=0,l(\".modal-glass\").scrollTop=0},S();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])f.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&S()},!0);function b(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const s=n(y());try{await navigator.clipboard.writeText(s)}catch{return void window.prompt(t.title||r,s)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}l(\".close-mod\").onclick=()=>w(!1),d.addEventListener(\"click\",t=>{t.target===d&&w(!1)}),u&&b(u,u.lastElementChild,t=>t.url,n.done),m&&b(m,m.lastElementChild,t=>t.text,n.copied),p&&\"function\"==typeof navigator.share&&(p.hidden=!1,p.onclick=async()=>{const{title:t,url:e,text:o}=y();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),p?.hidden&&p.parentElement!==f&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0),f.querySelector(\".m-item:not([hidden])\")||(f.hidden=!0)}(n,r,c);document.body?s():document.addEventListener(\"DOMContentLoaded\",s,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:null},o=document.currentScript;function r(t,e,n){const r=document,c=r.createElement(\"div\"),i=c.attachShadow({mode:\"open\"}),[a,s]=e;if(i.innerHTML=s,\"adoptedStyleSheets\"in i){const t=new CSSStyleSheet;t.replaceSync(a),i.adoptedStyleSheets=[t]}else{const t=r.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=a,i.prepend(t)}const l=t=>i.querySelector(t),d=l(\"#shareModal\"),m=l(\"#openShare\"),h=l(\".m-cp\"),u=l(\"[data-destinations]\"),f=l(\".m-slack\"),p=l(\".m-native\");function g(){const t=u.clientWidth;if(!t)return;const e=+u.dataset.limit,n=e>0,o=u.childElementCount-Number(!!u.lastElementChild?.hidden),c=parseFloat(r.defaultView.getComputedStyle(u).columnGap),i=u.dataset.labels,a=\"show\"===i||!n&&!i?165:44,s=Math.max(1,Math.min(o,n?e:o,Math.floor((t+c)/(a+c))));u.style.setProperty(\"--columns\",s),u.toggleAttribute(\"data-tight\",\"hide\"===i||!i&&(t+c)/s-c<145),u.toggleAttribute(\"data-single\",s>1&&o%s===1)}function w(t){if(t){d.showModal(),g();const t=new ResizeObserver(g);t.observe(u),d.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else d.close()}function y(){const t=window.location.href,e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function S(){const t=y(),{url:e,title:o,text:r}=t,c=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),l(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];c(\".m-\"+e,o,n)}const i={url:e,description:o},a=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),n=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(n?.trim())try{const t=new URL(n,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return t.href}catch{}}}();a&&(i.media=a),c(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",i),l(\".m-ma\")&&(l(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}c.lang=t.lang,o&&r.body.contains(o)?o.before(c):r.body.append(c),function(t){const e=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let e=t.parentElement;e;e=e.parentElement)o.push(e);let r;const c=new MutationObserver(i);function i(){if(!t.isConnected)return c.disconnect(),void e.removeEventListener(\"change\",i);const a=function(){for(const t of o)for(const e of[t.dataset.theme,t.dataset.bsTheme,t.dataset.colorScheme,...t.classList]){const t=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];if(t)return t.toLowerCase()}const t=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===t||\"light\"===t?t:e.matches?\"dark\":\"light\"}();a!==r&&(r=a,(t=>{for(const[e,o]of n.changes){const n=l('[data-swap=\"'+e+'\"]');for(const e of o){const o=e[0],r=e[\"dark\"===t?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}d.open&&g()})(a))}for(const t of o)c.observe(t,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});e.addEventListener(\"change\",i),i()}(c),m.onclick=()=>{S(),w(!0),u.scrollTop=0,l(\".modal-glass\").scrollTop=0},S();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])u.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&S()},!0);function b(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const i=n(y());try{await navigator.clipboard.writeText(i)}catch{return void window.prompt(t.title||r,i)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}l(\".close-mod\").onclick=()=>w(!1),d.addEventListener(\"click\",t=>{t.target===d&&w(!1)}),h&&b(h,h.lastElementChild,t=>t.url,n.done),f&&b(f,f.lastElementChild,t=>t.text,n.copied),p&&\"function\"==typeof navigator.share&&(p.hidden=!1,p.onclick=async()=>{const{title:t,url:e,text:o}=y();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),p?.hidden&&p.parentElement!==u&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0),u.querySelector(\".m-item:not([hidden])\")||(u.hidden=!0)}const[c,i]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function i(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function a(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+i(1)}return e[t]}}function s(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+i(n)}do{o=i(1);const t=i(2);if(!t){r=r+7&-8;let t=i(16);for(i(16);t--;)n[c++]=i(8);continue}let e,l;if(1===t)e=a(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=a(Array(32).fill(5));else{const t=257+i(5),n=1+i(5),o=4+i(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=i(3);const s=a(r);for(;c.length<t+n;){const t=s();if(t<16)c.push(t);else{const e=18===t?11+i(7):3+i(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=a(c.slice(0,t)),l=a(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+s(t-257,2);const o=1+s(l(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),a=()=>r(n,c,i);document.body?a():document.addEventListener(\"DOMContentLoaded\",a,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:t.x??t[23]},o=document.currentScript;function r(t,e,n){return t.replace(/\\{(url|title)\\}/g,(t,o)=>{const r=\"url\"===o?e:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(t,e){const n=t.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(e.svg.replace(/\\bcurrentColor\\b/gi,e.color)),n}const[s,a]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function s(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function a(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+s(1)}return e[t]}}function i(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+s(n)}do{o=s(1);const t=s(2);if(!t){r=r+7&-8;let t=s(16);for(s(16);t--;)n[c++]=s(8);continue}let e,l;if(1===t)e=a(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=a(Array(32).fill(5));else{const t=257+s(5),n=1+s(5),o=4+s(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=s(3);const i=a(r);for(;c.length<t+n;){const t=i();if(t<16)c.push(t);else{const e=18===t?11+s(7):3+s(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=a(c.slice(0,t)),l=a(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+i(t-257,2);const o=1+i(l(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),i=()=>function(t,e,n){const s=document,a=s.createElement(\"div\"),i=a.attachShadow({mode:\"open\"}),[l,d]=e;if(i.innerHTML=d,\"adoptedStyleSheets\"in i){const t=new CSSStyleSheet;t.replaceSync(l),i.adoptedStyleSheets=[t]}else{const t=s.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=l,i.prepend(t)}const h=t=>i.querySelector(t),m=h(\"#shareModal\"),u=h(\"#openShare\"),f=h(\".m-cp\"),p=h(\"[data-destinations]\"),g=h(\".m-slack\"),w=h(\".m-native\");a.lang=t.lang;const y=new Map,S=new Map(t.custom.map(t=>[t.id,t]));for(const t of p.querySelectorAll(\"[data-service]\")){const e=S.get(t.dataset.service);t.style.setProperty(\"--stripe\",e.color),t.firstElementChild.append(c(s,e)),y.set(t,e)}function b(){const t=p.clientWidth;if(!t)return;const e=+p.dataset.limit,n=e>0,o=p.childElementCount-Number(!!p.lastElementChild?.hidden),r=parseFloat(s.defaultView.getComputedStyle(p).columnGap),c=p.dataset.labels,a=\"show\"===c||!n&&!c?165:44,i=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(a+r))));p.style.setProperty(\"--columns\",i),p.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+r)/i-r<145),p.toggleAttribute(\"data-single\",i>1&&o%i===1)}function E(t){if(t){m.showModal(),b();const t=new ResizeObserver(b);t.observe(p),m.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else m.close()}function v(){const t=window.location.href,e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function C(){const t=v(),{url:e,title:o,text:c}=t;for(const[t,n]of y)t.href=r(n.template,e,o);const s=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),h(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];s(\".m-\"+e,o,n)}h(\".m-ma\")&&(h(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&s.body.contains(o)?o.before(a):s.body.append(a),function(t){const e=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let e=t.parentElement;e;e=e.parentElement)o.push(e);let r;const c=new MutationObserver(s);function s(){if(!t.isConnected)return c.disconnect(),void e.removeEventListener(\"change\",s);const a=function(){for(const t of o)for(const e of[t.dataset.theme,t.dataset.bsTheme,t.dataset.colorScheme,...t.classList]){const t=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];if(t)return t.toLowerCase()}const t=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===t||\"light\"===t?t:e.matches?\"dark\":\"light\"}();a!==r&&(r=a,(t=>{for(const[e,o]of n.changes){const n=h('[data-swap=\"'+e+'\"]');for(const e of o){const o=e[0],r=e[\"dark\"===t?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}m.open&&b()})(a))}for(const t of o)c.observe(t,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});e.addEventListener(\"change\",s),s()}(a),u.onclick=()=>{C(),E(!0),p.scrollTop=0,h(\".modal-glass\").scrollTop=0},C();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])p.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&C()},!0);function x(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const s=n(v());try{await navigator.clipboard.writeText(s)}catch{return void window.prompt(t.title||r,s)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}h(\".close-mod\").onclick=()=>E(!1),m.addEventListener(\"click\",t=>{t.target===m&&E(!1)}),f&&x(f,f.lastElementChild,t=>t.url,n.done),g&&x(g,g.lastElementChild,t=>t.text,n.copied),w&&\"function\"==typeof navigator.share&&(w.hidden=!1,w.onclick=async()=>{const{title:t,url:e,text:o}=v();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),w?.hidden&&w.parentElement!==p&&1===w.parentElement.childElementCount&&(w.parentElement.hidden=!0),p.querySelector(\".m-item:not([hidden])\")||(p.hidden=!0)}(n,s,a);document.body?i():document.addEventListener(\"DOMContentLoaded\",i,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:t.x??t[23]},o=document.currentScript;function r(t,e,n){return t.replace(/\\{(url|title)\\}/g,(t,o)=>{const r=\"url\"===o?e:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(t,e){const n=t.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(e.svg.replace(/\\bcurrentColor\\b/gi,e.color)),n}function a(t,e,n){const a=document,i=a.createElement(\"div\"),s=i.attachShadow({mode:\"open\"}),[l,d]=e;if(s.innerHTML=d,\"adoptedStyleSheets\"in s){const t=new CSSStyleSheet;t.replaceSync(l),s.adoptedStyleSheets=[t]}else{const t=a.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=l,s.prepend(t)}const m=t=>s.querySelector(t),u=m(\"#shareModal\"),h=m(\"#openShare\"),f=m(\".m-cp\"),p=m(\"[data-destinations]\"),g=m(\".m-slack\"),w=m(\".m-native\");i.lang=t.lang;const y=new Map,S=new Map(t.custom.map(t=>[t.id,t]));for(const t of p.querySelectorAll(\"[data-service]\")){const e=S.get(t.dataset.service);t.style.setProperty(\"--stripe\",e.color),t.firstElementChild.append(c(a,e)),y.set(t,e)}function b(){const t=p.clientWidth;if(!t)return;const e=+p.dataset.limit,n=e>0,o=p.childElementCount-Number(!!p.lastElementChild?.hidden),r=parseFloat(a.defaultView.getComputedStyle(p).columnGap),c=p.dataset.labels,i=\"show\"===c||!n&&!c?165:44,s=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(i+r))));p.style.setProperty(\"--columns\",s),p.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+r)/s-r<145),p.toggleAttribute(\"data-single\",s>1&&o%s===1)}function E(t){if(t){u.showModal(),b();const t=new ResizeObserver(b);t.observe(p),u.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else u.close()}function v(){const t=window.location.href,e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function C(){const t=v(),{url:e,title:o,text:c}=t;for(const[t,n]of y)t.href=r(n.template,e,o);const a=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),m(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];a(\".m-\"+e,o,n)}const i={url:e,description:o},s=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),n=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(n?.trim())try{const t=new URL(n,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return t.href}catch{}}}();s&&(i.media=s),a(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",i),m(\".m-ma\")&&(m(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&a.body.contains(o)?o.before(i):a.body.append(i),function(t){const e=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let e=t.parentElement;e;e=e.parentElement)o.push(e);let r;const c=new MutationObserver(a);function a(){if(!t.isConnected)return c.disconnect(),void e.removeEventListener(\"change\",a);const i=function(){for(const t of o)for(const e of[t.dataset.theme,t.dataset.bsTheme,t.dataset.colorScheme,...t.classList]){const t=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];if(t)return t.toLowerCase()}const t=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===t||\"light\"===t?t:e.matches?\"dark\":\"light\"}();i!==r&&(r=i,(t=>{for(const[e,o]of n.changes){const n=m('[data-swap=\"'+e+'\"]');for(const e of o){const o=e[0],r=e[\"dark\"===t?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}u.open&&b()})(i))}for(const t of o)c.observe(t,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});e.addEventListener(\"change\",a),a()}(i),h.onclick=()=>{C(),E(!0),p.scrollTop=0,m(\".modal-glass\").scrollTop=0},C();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])p.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&C()},!0);function x(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const a=n(v());try{await navigator.clipboard.writeText(a)}catch{return void window.prompt(t.title||r,a)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}m(\".close-mod\").onclick=()=>E(!1),u.addEventListener(\"click\",t=>{t.target===u&&E(!1)}),f&&x(f,f.lastElementChild,t=>t.url,n.done),g&&x(g,g.lastElementChild,t=>t.text,n.copied),w&&\"function\"==typeof navigator.share&&(w.hidden=!1,w.onclick=async()=>{const{title:t,url:e,text:o}=v();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),w?.hidden&&w.parentElement!==p&&1===w.parentElement.childElementCount&&(w.parentElement.hidden=!0),p.querySelector(\".m-item:not([hidden])\")||(p.hidden=!0)}const[i,s]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function a(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function i(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+a(1)}return e[t]}}function s(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+a(n)}do{o=a(1);const t=a(2);if(!t){r=r+7&-8;let t=a(16);for(a(16);t--;)n[c++]=a(8);continue}let e,l;if(1===t)e=i(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=i(Array(32).fill(5));else{const t=257+a(5),n=1+a(5),o=4+a(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=a(3);const s=i(r);for(;c.length<t+n;){const t=s();if(t<16)c.push(t);else{const e=18===t?11+a(7):3+a(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=i(c.slice(0,t)),l=i(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+s(t-257,2);const o=1+s(l(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),l=()=>a(n,i,s);document.body?l():document.addEventListener(\"DOMContentLoaded\",l,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:null},o=document.currentScript,[r,c]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function i(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function s(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+i(1)}return e[t]}}function a(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+i(n)}do{o=i(1);const t=i(2);if(!t){r=r+7&-8;let t=i(16);for(i(16);t--;)n[c++]=i(8);continue}let e,l;if(1===t)e=s(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=s(Array(32).fill(5));else{const t=257+i(5),n=1+i(5),o=4+i(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=i(3);const a=s(r);for(;c.length<t+n;){const t=a();if(t<16)c.push(t);else{const e=18===t?11+i(7):3+i(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=s(c.slice(0,t)),l=s(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+a(t-257,2);const o=1+a(l(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),i=()=>function(t,e,n){const r=document,c=r.createElement(\"div\"),i=c.attachShadow({mode:\"open\"}),[s,a]=e;if(i.innerHTML=a,\"adoptedStyleSheets\"in i){const t=new CSSStyleSheet;t.replaceSync(s),i.adoptedStyleSheets=[t]}else{const t=r.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=s,i.prepend(t)}const l=t=>i.querySelector(t),d=l(\"#shareModal\"),h=l(\"#openShare\"),f=l(\".m-cp\"),u=l(\"[data-destinations]\"),m=l(\".m-slack\"),p=l(\".m-native\");function g(){const t=u.clientWidth;if(!t)return;const e=+u.dataset.limit,n=e>0,o=u.childElementCount-Number(!!u.lastElementChild?.hidden),c=parseFloat(r.defaultView.getComputedStyle(u).columnGap),i=u.dataset.labels,s=\"show\"===i||!n&&!i?165:44,a=Math.max(1,Math.min(o,n?e:o,Math.floor((t+c)/(s+c))));u.style.setProperty(\"--columns\",a),u.toggleAttribute(\"data-tight\",\"hide\"===i||!i&&(t+c)/a-c<145),u.toggleAttribute(\"data-single\",a>1&&o%a===1)}function w(t){if(t){d.showModal(),g();const t=new ResizeObserver(g);t.observe(u),d.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else d.close()}function y(){const t=function(t,e){if(!e)return t;const n=t.indexOf(\"#\"),o=n<0||4&e?\"\":t.slice(n),r=n<0?t:t.slice(0,n),c=r.indexOf(\"?\");if(c<0||!(11&e))return r+o;const i=8&e?[]:r.slice(c+1).split(\"&\").filter(t=>{const n=new URLSearchParams(t).keys().next().value||\"\";return!(1&e&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&e&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,c)+(i.length?\"?\"+i.join(\"&\"):\"\")+o}(window.location.href,n.filters),e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function S(){const t=y(),{url:e,title:o,text:r}=t,c=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),l(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];c(\".m-\"+e,o,n)}l(\".m-ma\")&&(l(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}c.lang=t.lang,o&&r.body.contains(o)?o.before(c):r.body.append(c),function(t){const e=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let e=t.parentElement;e;e=e.parentElement)o.push(e);let r;const c=new MutationObserver(i);function i(){if(!t.isConnected)return c.disconnect(),void e.removeEventListener(\"change\",i);const s=function(){for(const t of o)for(const e of[t.dataset.theme,t.dataset.bsTheme,t.dataset.colorScheme,...t.classList]){const t=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];if(t)return t.toLowerCase()}const t=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===t||\"light\"===t?t:e.matches?\"dark\":\"light\"}();s!==r&&(r=s,(t=>{for(const[e,o]of n.changes){const n=l('[data-swap=\"'+e+'\"]');for(const e of o){const o=e[0],r=e[\"dark\"===t?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}d.open&&g()})(s))}for(const t of o)c.observe(t,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});e.addEventListener(\"change\",i),i()}(c),h.onclick=()=>{S(),w(!0),u.scrollTop=0,l(\".modal-glass\").scrollTop=0},S();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])u.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&S()},!0);function b(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const i=n(y());try{await navigator.clipboard.writeText(i)}catch{return void window.prompt(t.title||r,i)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}l(\".close-mod\").onclick=()=>w(!1),d.addEventListener(\"click\",t=>{t.target===d&&w(!1)}),f&&b(f,f.lastElementChild,t=>t.url,n.done),m&&b(m,m.lastElementChild,t=>t.text,n.copied),p&&\"function\"==typeof navigator.share&&(p.hidden=!1,p.onclick=async()=>{const{title:t,url:e,text:o}=y();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),p?.hidden&&p.parentElement!==u&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0),u.querySelector(\".m-item:not([hidden])\")||(u.hidden=!0)}(n,r,c);document.body?i():document.addEventListener(\"DOMContentLoaded\",i,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:null},o=document.currentScript;function r(t,e){if(!e)return t;const n=t.indexOf(\"#\"),o=n<0||4&e?\"\":t.slice(n),r=n<0?t:t.slice(0,n),i=r.indexOf(\"?\");if(i<0||!(11&e))return r+o;const c=8&e?[]:r.slice(i+1).split(\"&\").filter(t=>{const n=new URLSearchParams(t).keys().next().value||\"\";return!(1&e&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&e&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,i)+(c.length?\"?\"+c.join(\"&\"):\"\")+o}function i(t,e,n){const i=document,c=i.createElement(\"div\"),s=c.attachShadow({mode:\"open\"}),[a,l]=e;if(s.innerHTML=l,\"adoptedStyleSheets\"in s){const t=new CSSStyleSheet;t.replaceSync(a),s.adoptedStyleSheets=[t]}else{const t=i.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=a,s.prepend(t)}const d=t=>s.querySelector(t),m=d(\"#shareModal\"),u=d(\"#openShare\"),f=d(\".m-cp\"),h=d(\"[data-destinations]\"),p=d(\".m-slack\"),g=d(\".m-native\");function w(){const t=h.clientWidth;if(!t)return;const e=+h.dataset.limit,n=e>0,o=h.childElementCount-Number(!!h.lastElementChild?.hidden),r=parseFloat(i.defaultView.getComputedStyle(h).columnGap),c=h.dataset.labels,s=\"show\"===c||!n&&!c?165:44,a=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(s+r))));h.style.setProperty(\"--columns\",a),h.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+r)/a-r<145),h.toggleAttribute(\"data-single\",a>1&&o%a===1)}function y(t){if(t){m.showModal(),w();const t=new ResizeObserver(w);t.observe(h),m.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else m.close()}function b(){const t=r(window.location.href,n.filters),e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function S(){const t=b(),{url:e,title:o,text:i}=t,c=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),d(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];c(\".m-\"+e,o,n)}const s={url:e,description:o},a=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),o=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(o?.trim())try{const t=new URL(o,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return r(t.href,n.filters)}catch{}}}();a&&(s.media=a),c(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",s),d(\".m-ma\")&&(d(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(i))}c.lang=t.lang,o&&i.body.contains(o)?o.before(c):i.body.append(c),function(t){const e=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let e=t.parentElement;e;e=e.parentElement)o.push(e);let r;const i=new MutationObserver(c);function c(){if(!t.isConnected)return i.disconnect(),void e.removeEventListener(\"change\",c);const s=function(){for(const t of o)for(const e of[t.dataset.theme,t.dataset.bsTheme,t.dataset.colorScheme,...t.classList]){const t=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];if(t)return t.toLowerCase()}const t=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===t||\"light\"===t?t:e.matches?\"dark\":\"light\"}();s!==r&&(r=s,(t=>{for(const[e,o]of n.changes){const n=d('[data-swap=\"'+e+'\"]');for(const e of o){const o=e[0],r=e[\"dark\"===t?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}m.open&&w()})(s))}for(const t of o)i.observe(t,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});e.addEventListener(\"change\",c),c()}(c),u.onclick=()=>{S(),y(!0),h.scrollTop=0,d(\".modal-glass\").scrollTop=0},S();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])h.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&S()},!0);function E(t,e,n,o){const r=e.textContent;let i;t.onclick=async()=>{const c=n(b());try{await navigator.clipboard.writeText(c)}catch{return void window.prompt(t.title||r,c)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(i),i=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}d(\".close-mod\").onclick=()=>y(!1),m.addEventListener(\"click\",t=>{t.target===m&&y(!1)}),f&&E(f,f.lastElementChild,t=>t.url,n.done),p&&E(p,p.lastElementChild,t=>t.text,n.copied),g&&\"function\"==typeof navigator.share&&(g.hidden=!1,g.onclick=async()=>{const{title:t,url:e,text:o}=b();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),g?.hidden&&g.parentElement!==h&&1===g.parentElement.childElementCount&&(g.parentElement.hidden=!0),h.querySelector(\".m-item:not([hidden])\")||(h.hidden=!0)}const[c,s]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,i=0;function c(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function s(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+c(1)}return e[t]}}function a(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+c(n)}do{o=c(1);const t=c(2);if(!t){r=r+7&-8;let t=c(16);for(c(16);t--;)n[i++]=c(8);continue}let e,l;if(1===t)e=s(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=s(Array(32).fill(5));else{const t=257+c(5),n=1+c(5),o=4+c(4),r=[],i=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=c(3);const a=s(r);for(;i.length<t+n;){const t=a();if(t<16)i.push(t);else{const e=18===t?11+c(7):3+c(t-14);i.push(...Array(e).fill(16===t?i[i.length-1]:0))}}e=s(i.slice(0,t)),l=s(i.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[i++]=t;else{let e=285===t?258:3+a(t-257,2);const o=1+a(l(),1);for(;e--;)n[i]=n[i-o],i++}}}while(!o);if(i!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),a=()=>i(n,c,s);document.body?a():document.addEventListener(\"DOMContentLoaded\",a,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:t.x??t[23]},o=document.currentScript;function r(t,e,n){return t.replace(/\\{(url|title)\\}/g,(t,o)=>{const r=\"url\"===o?e:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(t,e){const n=t.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(e.svg.replace(/\\bcurrentColor\\b/gi,e.color)),n}const[s,i]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function s(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function i(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+s(1)}return e[t]}}function a(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+s(n)}do{o=s(1);const t=s(2);if(!t){r=r+7&-8;let t=s(16);for(s(16);t--;)n[c++]=s(8);continue}let e,l;if(1===t)e=i(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=i(Array(32).fill(5));else{const t=257+s(5),n=1+s(5),o=4+s(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=s(3);const a=i(r);for(;c.length<t+n;){const t=a();if(t<16)c.push(t);else{const e=18===t?11+s(7):3+s(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=i(c.slice(0,t)),l=i(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+a(t-257,2);const o=1+a(l(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),a=()=>function(t,e,n){const s=document,i=s.createElement(\"div\"),a=i.attachShadow({mode:\"open\"}),[l,d]=e;if(a.innerHTML=d,\"adoptedStyleSheets\"in a){const t=new CSSStyleSheet;t.replaceSync(l),a.adoptedStyleSheets=[t]}else{const t=s.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=l,a.prepend(t)}const u=t=>a.querySelector(t),f=u(\"#shareModal\"),h=u(\"#openShare\"),m=u(\".m-cp\"),p=u(\"[data-destinations]\"),g=u(\".m-slack\"),w=u(\".m-native\");i.lang=t.lang;const y=new Map,b=new Map(t.custom.map(t=>[t.id,t]));for(const t of p.querySelectorAll(\"[data-service]\")){const e=b.get(t.dataset.service);t.style.setProperty(\"--stripe\",e.color),t.firstElementChild.append(c(s,e)),y.set(t,e)}function S(){const t=p.clientWidth;if(!t)return;const e=+p.dataset.limit,n=e>0,o=p.childElementCount-Number(!!p.lastElementChild?.hidden),r=parseFloat(s.defaultView.getComputedStyle(p).columnGap),c=p.dataset.labels,i=\"show\"===c||!n&&!c?165:44,a=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(i+r))));p.style.setProperty(\"--columns\",a),p.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+r)/a-r<145),p.toggleAttribute(\"data-single\",a>1&&o%a===1)}function E(t){if(t){f.showModal(),S();const t=new ResizeObserver(S);t.observe(p),f.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else f.close()}function v(){const t=function(t,e){if(!e)return t;const n=t.indexOf(\"#\"),o=n<0||4&e?\"\":t.slice(n),r=n<0?t:t.slice(0,n),c=r.indexOf(\"?\");if(c<0||!(11&e))return r+o;const s=8&e?[]:r.slice(c+1).split(\"&\").filter(t=>{const n=new URLSearchParams(t).keys().next().value||\"\";return!(1&e&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&e&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,c)+(s.length?\"?\"+s.join(\"&\"):\"\")+o}(window.location.href,n.filters),e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function k(){const t=v(),{url:e,title:o,text:c}=t;for(const[t,n]of y)t.href=r(n.template,e,o);const s=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),u(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];s(\".m-\"+e,o,n)}u(\".m-ma\")&&(u(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&s.body.contains(o)?o.before(i):s.body.append(i),function(t){const e=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let e=t.parentElement;e;e=e.parentElement)o.push(e);let r;const c=new MutationObserver(s);function s(){if(!t.isConnected)return c.disconnect(),void e.removeEventListener(\"change\",s);const i=function(){for(const t of o)for(const e of[t.dataset.theme,t.dataset.bsTheme,t.dataset.colorScheme,...t.classList]){const t=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];if(t)return t.toLowerCase()}const t=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===t||\"light\"===t?t:e.matches?\"dark\":\"light\"}();i!==r&&(r=i,(t=>{for(const[e,o]of n.changes){const n=u('[data-swap=\"'+e+'\"]');for(const e of o){const o=e[0],r=e[\"dark\"===t?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}f.open&&S()})(i))}for(const t of o)c.observe(t,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});e.addEventListener(\"change\",s),s()}(i),h.onclick=()=>{k(),E(!0),p.scrollTop=0,u(\".modal-glass\").scrollTop=0},k();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])p.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&k()},!0);function C(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const s=n(v());try{await navigator.clipboard.writeText(s)}catch{return void window.prompt(t.title||r,s)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}u(\".close-mod\").onclick=()=>E(!1),f.addEventListener(\"click\",t=>{t.target===f&&E(!1)}),m&&C(m,m.lastElementChild,t=>t.url,n.done),g&&C(g,g.lastElementChild,t=>t.text,n.copied),w&&\"function\"==typeof navigator.share&&(w.hidden=!1,w.onclick=async()=>{const{title:t,url:e,text:o}=v();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),w?.hidden&&w.parentElement!==p&&1===w.parentElement.childElementCount&&(w.parentElement.hidden=!0),p.querySelector(\".m-item:not([hidden])\")||(p.hidden=!0)}(n,s,i);document.body?a():document.addEventListener(\"DOMContentLoaded\",a,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:t.x??t[23]},o=document.currentScript;function r(t,e,n){return t.replace(/\\{(url|title)\\}/g,(t,o)=>{const r=\"url\"===o?e:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(t,e){const n=t.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(e.svg.replace(/\\bcurrentColor\\b/gi,e.color)),n}function i(t,e){if(!e)return t;const n=t.indexOf(\"#\"),o=n<0||4&e?\"\":t.slice(n),r=n<0?t:t.slice(0,n),c=r.indexOf(\"?\");if(c<0||!(11&e))return r+o;const i=8&e?[]:r.slice(c+1).split(\"&\").filter(t=>{const n=new URLSearchParams(t).keys().next().value||\"\";return!(1&e&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&e&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,c)+(i.length?\"?\"+i.join(\"&\"):\"\")+o}function s(t,e,n){const s=document,a=s.createElement(\"div\"),l=a.attachShadow({mode:\"open\"}),[d,m]=e;if(l.innerHTML=m,\"adoptedStyleSheets\"in l){const t=new CSSStyleSheet;t.replaceSync(d),l.adoptedStyleSheets=[t]}else{const t=s.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=d,l.prepend(t)}const u=t=>l.querySelector(t),f=u(\"#shareModal\"),h=u(\"#openShare\"),p=u(\".m-cp\"),g=u(\"[data-destinations]\"),w=u(\".m-slack\"),y=u(\".m-native\");a.lang=t.lang;const b=new Map,S=new Map(t.custom.map(t=>[t.id,t]));for(const t of g.querySelectorAll(\"[data-service]\")){const e=S.get(t.dataset.service);t.style.setProperty(\"--stripe\",e.color),t.firstElementChild.append(c(s,e)),b.set(t,e)}function E(){const t=g.clientWidth;if(!t)return;const e=+g.dataset.limit,n=e>0,o=g.childElementCount-Number(!!g.lastElementChild?.hidden),r=parseFloat(s.defaultView.getComputedStyle(g).columnGap),c=g.dataset.labels,i=\"show\"===c||!n&&!c?165:44,a=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(i+r))));g.style.setProperty(\"--columns\",a),g.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+r)/a-r<145),g.toggleAttribute(\"data-single\",a>1&&o%a===1)}function v(t){if(t){f.showModal(),E();const t=new ResizeObserver(E);t.observe(g),f.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else f.close()}function k(){const t=i(window.location.href,n.filters),e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function C(){const t=k(),{url:e,title:o,text:c}=t;for(const[t,n]of b)t.href=r(n.template,e,o);const s=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),u(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];s(\".m-\"+e,o,n)}const a={url:e,description:o},l=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),o=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(o?.trim())try{const t=new URL(o,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return i(t.href,n.filters)}catch{}}}();l&&(a.media=l),s(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",a),u(\".m-ma\")&&(u(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&s.body.contains(o)?o.before(a):s.body.append(a),function(t){const e=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let e=t.parentElement;e;e=e.parentElement)o.push(e);let r;const c=new MutationObserver(i);function i(){if(!t.isConnected)return c.disconnect(),void e.removeEventListener(\"change\",i);const s=function(){for(const t of o)for(const e of[t.dataset.theme,t.dataset.bsTheme,t.dataset.colorScheme,...t.classList]){const t=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];if(t)return t.toLowerCase()}const t=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===t||\"light\"===t?t:e.matches?\"dark\":\"light\"}();s!==r&&(r=s,(t=>{for(const[e,o]of n.changes){const n=u('[data-swap=\"'+e+'\"]');for(const e of o){const o=e[0],r=e[\"dark\"===t?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}f.open&&E()})(s))}for(const t of o)c.observe(t,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});e.addEventListener(\"change\",i),i()}(a),h.onclick=()=>{C(),v(!0),g.scrollTop=0,u(\".modal-glass\").scrollTop=0},C();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])g.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&C()},!0);function x(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const i=n(k());try{await navigator.clipboard.writeText(i)}catch{return void window.prompt(t.title||r,i)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}u(\".close-mod\").onclick=()=>v(!1),f.addEventListener(\"click\",t=>{t.target===f&&v(!1)}),p&&x(p,p.lastElementChild,t=>t.url,n.done),w&&x(w,w.lastElementChild,t=>t.text,n.copied),y&&\"function\"==typeof navigator.share&&(y.hidden=!1,y.onclick=async()=>{const{title:t,url:e,text:o}=k();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),y?.hidden&&y.parentElement!==g&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0),g.querySelector(\".m-item:not([hidden])\")||(g.hidden=!0)}const[a,l]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function i(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function s(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+i(1)}return e[t]}}function a(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+i(n)}do{o=i(1);const t=i(2);if(!t){r=r+7&-8;let t=i(16);for(i(16);t--;)n[c++]=i(8);continue}let e,l;if(1===t)e=s(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=s(Array(32).fill(5));else{const t=257+i(5),n=1+i(5),o=4+i(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=i(3);const a=s(r);for(;c.length<t+n;){const t=a();if(t<16)c.push(t);else{const e=18===t?11+i(7):3+i(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=s(c.slice(0,t)),l=s(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+a(t-257,2);const o=1+a(l(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),d=()=>s(n,a,l);document.body?d():document.addEventListener(\"DOMContentLoaded\",d,{once:!0})}","!async function(e,t){\"use strict\";const n={lang:e.a??e[0],custom:null},o=document.currentScript;function r(e,t,n){const r=document,c=r.createElement(\"div\"),a=c.attachShadow({mode:\"open\"}),[s,l]=t;if(a.innerHTML=l,\"adoptedStyleSheets\"in a){const e=new CSSStyleSheet;e.replaceSync(s),a.adoptedStyleSheets=[e]}else{const e=r.createElement(\"style\");o?.nonce&&(e.nonce=o.nonce),e.textContent=s,a.prepend(e)}const i=e=>a.querySelector(e),d=i(\"#shareModal\"),h=i(\"#openShare\"),m=i(\".m-cp\"),u=i(\"[data-destinations]\"),f=i(\".m-slack\"),p=i(\".m-native\");function y(){const e=u.clientWidth;if(!e)return;const t=+u.dataset.limit,n=t>0,o=u.childElementCount-Number(!!u.lastElementChild?.hidden),c=parseFloat(r.defaultView.getComputedStyle(u).columnGap),a=u.dataset.labels,s=\"show\"===a||!n&&!a?165:44,l=Math.max(1,Math.min(o,n?t:o,Math.floor((e+c)/(s+c))));u.style.setProperty(\"--columns\",l),u.toggleAttribute(\"data-tight\",\"hide\"===a||!a&&(e+c)/l-c<145),u.toggleAttribute(\"data-single\",l>1&&o%l===1)}function g(e){if(e){if(n.layouts){const e=r.defaultView.matchMedia(\"(min-width: 768px)\"),t=()=>function(e,t,o){\"auto\"===t?delete u.dataset.labels:u.dataset.labels=t,d.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?d.style.removeProperty(\"--glyph-size\"):d.style.setProperty(\"--glyph-size\",o+\"px\");const c=Array.from(u.querySelectorAll(\".m-item\")),s=e>0,l=Math.max(1,s?Math.min(e,c.length):Math.ceil(c.length/-e)),i=u.contains(a.activeElement)?a.activeElement:null;if(s)u.firstElementChild?.classList.contains(\"stack\")&&u.replaceChildren(...c);else{const t=r.createDocumentFragment(),o=-e;for(let e=0;e<c.length;e+=o){const n=r.createElement(\"div\");n.className=\"stack\",n.append(...c.slice(e,e+o)),t.append(n)}u.replaceChildren(t),n.layouts&&p?.hidden&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0)}u.dataset.limit=e,d.style.setProperty(\"--limit\",(1===l?330:60+220*l)+\"px\"),d.open&&y(),i&&a.activeElement!==i&&i.focus()}(...n.layouts[e.matches?0:1]);t(),e.addEventListener(\"change\",t),d.addEventListener(\"close\",()=>e.removeEventListener(\"change\",t),{once:!0})}d.showModal(),y();const e=new ResizeObserver(y);e.observe(u),d.addEventListener(\"close\",()=>e.disconnect(),{once:!0})}else d.close()}function E(){const e=window.location.href,t=document.title;return{url:e,title:t,text:t?t+\" \"+e:e}}function w(){const e=E(),{url:t,title:o,text:r}=e,c=(e,t,n)=>{const o=new URL(t);o.search=new URLSearchParams(n).toString(),i(e).href=o.href};for(const[t,o,r]of n.links){const n={};for(const[t,o]of r)n[t]=e[o];c(\".m-\"+t,o,n)}i(\".m-ma\")&&(i(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}c.lang=e.lang,o&&r.body.contains(o)?o.before(c):r.body.append(c),function(e){const t=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let t=e.parentElement;t;t=t.parentElement)o.push(t);let r;const c=new MutationObserver(a);function a(){if(!e.isConnected)return c.disconnect(),void t.removeEventListener(\"change\",a);const s=function(){for(const e of o)for(const t of[e.dataset.theme,e.dataset.bsTheme,e.dataset.colorScheme,...e.classList]){const e=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(t)?.[1];if(e)return e.toLowerCase()}const e=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===e||\"light\"===e?e:t.matches?\"dark\":\"light\"}();s!==r&&(r=s,(e=>{for(const[t,o]of n.changes){const n=i('[data-swap=\"'+t+'\"]');for(const t of o){const o=t[0],r=t[\"dark\"===e?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}d.open&&y()})(s))}for(const e of o)c.observe(e,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});t.addEventListener(\"change\",a),a()}(c),h.onclick=()=>{w(),g(!0),u.scrollTop=0,i(\".modal-glass\").scrollTop=0},w();for(const e of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])u.addEventListener(e,e=>{e.target.closest(\"a.m-item\")&&w()},!0);function v(e,t,n,o){const r=t.textContent;let c;e.onclick=async()=>{const a=n(E());try{await navigator.clipboard.writeText(a)}catch{return void window.prompt(e.title||r,a)}t.textContent=o,e.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{t.textContent=r,e.removeAttribute(\"data-copied\")},2e3)}}i(\".close-mod\").onclick=()=>g(!1),d.addEventListener(\"click\",e=>{e.target===d&&g(!1)}),m&&v(m,m.lastElementChild,e=>e.url,n.done),f&&v(f,f.lastElementChild,e=>e.text,n.copied),p&&\"function\"==typeof navigator.share&&(p.hidden=!1,p.onclick=async()=>{const{title:e,url:t,text:o}=E();try{await navigator.share({title:e,text:e,url:t})}catch(e){\"AbortError\"!==e?.name&&window.prompt(n.copy,t)}}),p?.hidden&&p.parentElement!==u&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0),u.querySelector(\".m-item:not([hidden])\")||(u.hidden=!0)}const[c,a]=await async function(e,t){const n=function(e){const t=new Uint8Array(4*e.length/5);for(let n=0,o=0;n<e.length;n+=5){let r=0;for(let t=Math.min(5,e.length-n);t;){const o=e.charCodeAt(n+--t);r=85*r+o-35-(o>60)-(o>92)}for(let e=4;e--;r>>>=8)t[o++]=r}return t}(e);if(\"function\"==typeof DecompressionStream)try{const e=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(e).json()}catch{}return JSON.parse((new TextDecoder).decode(function(e,t){const n=new Uint8Array(t);let o,r=16,c=0;function a(t){const n=r>>3,o=r%8;if(r+=t,r>8*e.length)throw Error();return(e[n]|e[n+1]<<8|e[n+2]<<16)>>>o&(1<<t)-1}function s(e){const t=[];let n=1;for(let o=1;o<=15;o++)n*=2,e.forEach((e,r)=>{e===o&&(t[n++]=r)});return()=>{let e=1;for(;void 0===t[e];){if(e>=32768)throw Error();e=2*e+a(1)}return t[e]}}function l(e,t){const n=(e>>t)-1;return n<1?e:((1<<t)+e%(1<<t)<<n)+a(n)}do{o=a(1);const e=a(2);if(!e){r=r+7&-8;let e=a(16);for(a(16);e--;)n[c++]=a(8);continue}let t,i;if(1===e)t=s(Array.from({length:288},(e,t)=>t<144?8:t<256?9:t<280?7:8)),i=s(Array(32).fill(5));else{const e=257+a(5),n=1+a(5),o=4+a(4),r=[],c=[];for(let e=0;e<o;e++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][e]]=a(3);const l=s(r);for(;c.length<e+n;){const e=l();if(e<16)c.push(e);else{const t=18===e?11+a(7):3+a(e-14);c.push(...Array(t).fill(16===e?c[c.length-1]:0))}}t=s(c.slice(0,e)),i=s(c.slice(e))}for(;;){const e=t();if(256===e)break;if(e<256)n[c++]=e;else{let t=285===e?258:3+l(e-257,2);const o=1+l(i(),1);for(;t--;)n[c]=n[c-o],c++}}}while(!o);if(c!==t)throw Error();return n}(n,t)))}(t,ASSET_SIZE),s=()=>r(n,c,a);document.body?s():document.addEventListener(\"DOMContentLoaded\",s,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:null},o=document.currentScript;function r(t,e,n){const r=document,a=r.createElement(\"div\"),c=a.attachShadow({mode:\"open\"}),[i,s]=e;if(c.innerHTML=s,\"adoptedStyleSheets\"in c){const t=new CSSStyleSheet;t.replaceSync(i),c.adoptedStyleSheets=[t]}else{const t=r.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=i,c.prepend(t)}const l=t=>c.querySelector(t),d=l(\"#shareModal\"),m=l(\"#openShare\"),h=l(\".m-cp\"),u=l(\"[data-destinations]\"),f=l(\".m-slack\"),p=l(\".m-native\");function g(){const t=u.clientWidth;if(!t)return;const e=+u.dataset.limit,n=e>0,o=u.childElementCount-Number(!!u.lastElementChild?.hidden),a=parseFloat(r.defaultView.getComputedStyle(u).columnGap),c=u.dataset.labels,i=\"show\"===c||!n&&!c?165:44,s=Math.max(1,Math.min(o,n?e:o,Math.floor((t+a)/(i+a))));u.style.setProperty(\"--columns\",s),u.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+a)/s-a<145),u.toggleAttribute(\"data-single\",s>1&&o%s===1)}function y(t){if(t){if(n.layouts){const t=r.defaultView.matchMedia(\"(min-width: 768px)\"),e=()=>function(t,e,o){\"auto\"===e?delete u.dataset.labels:u.dataset.labels=e,d.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?d.style.removeProperty(\"--glyph-size\"):d.style.setProperty(\"--glyph-size\",o+\"px\");const a=Array.from(u.querySelectorAll(\".m-item\")),i=t>0,s=Math.max(1,i?Math.min(t,a.length):Math.ceil(a.length/-t)),l=u.contains(c.activeElement)?c.activeElement:null;if(i)u.firstElementChild?.classList.contains(\"stack\")&&u.replaceChildren(...a);else{const e=r.createDocumentFragment(),o=-t;for(let t=0;t<a.length;t+=o){const n=r.createElement(\"div\");n.className=\"stack\",n.append(...a.slice(t,t+o)),e.append(n)}u.replaceChildren(e),n.layouts&&p?.hidden&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0)}u.dataset.limit=t,d.style.setProperty(\"--limit\",(1===s?330:60+220*s)+\"px\"),d.open&&g(),l&&c.activeElement!==l&&l.focus()}(...n.layouts[t.matches?0:1]);e(),t.addEventListener(\"change\",e),d.addEventListener(\"close\",()=>t.removeEventListener(\"change\",e),{once:!0})}d.showModal(),g();const t=new ResizeObserver(g);t.observe(u),d.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else d.close()}function w(){const t=window.location.href,e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function E(){const t=w(),{url:e,title:o,text:r}=t,a=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),l(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];a(\".m-\"+e,o,n)}const c={url:e,description:o},i=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),n=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(n?.trim())try{const t=new URL(n,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return t.href}catch{}}}();i&&(c.media=i),a(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",c),l(\".m-ma\")&&(l(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}a.lang=t.lang,o&&r.body.contains(o)?o.before(a):r.body.append(a),function(t){const e=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let e=t.parentElement;e;e=e.parentElement)o.push(e);let r;const a=new MutationObserver(c);function c(){if(!t.isConnected)return a.disconnect(),void e.removeEventListener(\"change\",c);const i=function(){for(const t of o)for(const e of[t.dataset.theme,t.dataset.bsTheme,t.dataset.colorScheme,...t.classList]){const t=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];if(t)return t.toLowerCase()}const t=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===t||\"light\"===t?t:e.matches?\"dark\":\"light\"}();i!==r&&(r=i,(t=>{for(const[e,o]of n.changes){const n=l('[data-swap=\"'+e+'\"]');for(const e of o){const o=e[0],r=e[\"dark\"===t?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}d.open&&g()})(i))}for(const t of o)a.observe(t,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});e.addEventListener(\"change\",c),c()}(a),m.onclick=()=>{E(),y(!0),u.scrollTop=0,l(\".modal-glass\").scrollTop=0},E();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])u.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&E()},!0);function b(t,e,n,o){const r=e.textContent;let a;t.onclick=async()=>{const c=n(w());try{await navigator.clipboard.writeText(c)}catch{return void window.prompt(t.title||r,c)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(a),a=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}l(\".close-mod\").onclick=()=>y(!1),d.addEventListener(\"click\",t=>{t.target===d&&y(!1)}),h&&b(h,h.lastElementChild,t=>t.url,n.done),f&&b(f,f.lastElementChild,t=>t.text,n.copied),p&&\"function\"==typeof navigator.share&&(p.hidden=!1,p.onclick=async()=>{const{title:t,url:e,text:o}=w();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),p?.hidden&&p.parentElement!==u&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0),u.querySelector(\".m-item:not([hidden])\")||(u.hidden=!0)}const[a,c]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,a=0;function c(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function i(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+c(1)}return e[t]}}function s(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+c(n)}do{o=c(1);const t=c(2);if(!t){r=r+7&-8;let t=c(16);for(c(16);t--;)n[a++]=c(8);continue}let e,l;if(1===t)e=i(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=i(Array(32).fill(5));else{const t=257+c(5),n=1+c(5),o=4+c(4),r=[],a=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=c(3);const s=i(r);for(;a.length<t+n;){const t=s();if(t<16)a.push(t);else{const e=18===t?11+c(7):3+c(t-14);a.push(...Array(e).fill(16===t?a[a.length-1]:0))}}e=i(a.slice(0,t)),l=i(a.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[a++]=t;else{let e=285===t?258:3+s(t-257,2);const o=1+s(l(),1);for(;e--;)n[a]=n[a-o],a++}}}while(!o);if(a!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),i=()=>r(n,a,c);document.body?i():document.addEventListener(\"DOMContentLoaded\",i,{once:!0})}","!async function(e,t){\"use strict\";const n={lang:e.a??e[0],custom:e.x??e[23]},o=document.currentScript;function r(e,t,n){return e.replace(/\\{(url|title)\\}/g,(e,o)=>{const r=\"url\"===o?t:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(e,t){const n=e.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(t.svg.replace(/\\bcurrentColor\\b/gi,t.color)),n}function a(e,t,n){const a=document,s=a.createElement(\"div\"),l=s.attachShadow({mode:\"open\"}),[i,d]=t;if(l.innerHTML=d,\"adoptedStyleSheets\"in l){const e=new CSSStyleSheet;e.replaceSync(i),l.adoptedStyleSheets=[e]}else{const e=a.createElement(\"style\");o?.nonce&&(e.nonce=o.nonce),e.textContent=i,l.prepend(e)}const m=e=>l.querySelector(e),h=m(\"#shareModal\"),u=m(\"#openShare\"),f=m(\".m-cp\"),p=m(\"[data-destinations]\"),g=m(\".m-slack\"),y=m(\".m-native\");s.lang=e.lang;const E=new Map,w=new Map(e.custom.map(e=>[e.id,e]));for(const e of p.querySelectorAll(\"[data-service]\")){const t=w.get(e.dataset.service);e.style.setProperty(\"--stripe\",t.color),e.firstElementChild.append(c(a,t)),E.set(e,t)}function v(){const e=p.clientWidth;if(!e)return;const t=+p.dataset.limit,n=t>0,o=p.childElementCount-Number(!!p.lastElementChild?.hidden),r=parseFloat(a.defaultView.getComputedStyle(p).columnGap),c=p.dataset.labels,s=\"show\"===c||!n&&!c?165:44,l=Math.max(1,Math.min(o,n?t:o,Math.floor((e+r)/(s+r))));p.style.setProperty(\"--columns\",l),p.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(e+r)/l-r<145),p.toggleAttribute(\"data-single\",l>1&&o%l===1)}function b(e){if(e){if(n.layouts){const e=a.defaultView.matchMedia(\"(min-width: 768px)\"),t=()=>function(e,t,o){\"auto\"===t?delete p.dataset.labels:p.dataset.labels=t,h.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?h.style.removeProperty(\"--glyph-size\"):h.style.setProperty(\"--glyph-size\",o+\"px\");const r=Array.from(p.querySelectorAll(\".m-item\")),c=e>0,s=Math.max(1,c?Math.min(e,r.length):Math.ceil(r.length/-e)),i=p.contains(l.activeElement)?l.activeElement:null;if(c)p.firstElementChild?.classList.contains(\"stack\")&&p.replaceChildren(...r);else{const t=a.createDocumentFragment(),o=-e;for(let e=0;e<r.length;e+=o){const n=a.createElement(\"div\");n.className=\"stack\",n.append(...r.slice(e,e+o)),t.append(n)}p.replaceChildren(t),n.layouts&&y?.hidden&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0)}p.dataset.limit=e,h.style.setProperty(\"--limit\",(1===s?330:60+220*s)+\"px\"),h.open&&v(),i&&l.activeElement!==i&&i.focus()}(...n.layouts[e.matches?0:1]);t(),e.addEventListener(\"change\",t),h.addEventListener(\"close\",()=>e.removeEventListener(\"change\",t),{once:!0})}h.showModal(),v();const e=new ResizeObserver(v);e.observe(p),h.addEventListener(\"close\",()=>e.disconnect(),{once:!0})}else h.close()}function S(){const e=window.location.href,t=document.title;return{url:e,title:t,text:t?t+\" \"+e:e}}function C(){const e=S(),{url:t,title:o,text:c}=e;for(const[e,n]of E)e.href=r(n.template,t,o);const a=(e,t,n)=>{const o=new URL(t);o.search=new URLSearchParams(n).toString(),m(e).href=o.href};for(const[t,o,r]of n.links){const n={};for(const[t,o]of r)n[t]=e[o];a(\".m-\"+t,o,n)}m(\".m-ma\")&&(m(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&a.body.contains(o)?o.before(s):a.body.append(s),function(e){const t=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let t=e.parentElement;t;t=t.parentElement)o.push(t);let r;const c=new MutationObserver(a);function a(){if(!e.isConnected)return c.disconnect(),void t.removeEventListener(\"change\",a);const s=function(){for(const e of o)for(const t of[e.dataset.theme,e.dataset.bsTheme,e.dataset.colorScheme,...e.classList]){const e=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(t)?.[1];if(e)return e.toLowerCase()}const e=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===e||\"light\"===e?e:t.matches?\"dark\":\"light\"}();s!==r&&(r=s,(e=>{for(const[t,o]of n.changes){const n=m('[data-swap=\"'+t+'\"]');for(const t of o){const o=t[0],r=t[\"dark\"===e?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}h.open&&v()})(s))}for(const e of o)c.observe(e,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});t.addEventListener(\"change\",a),a()}(s),u.onclick=()=>{C(),b(!0),p.scrollTop=0,m(\".modal-glass\").scrollTop=0},C();for(const e of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])p.addEventListener(e,e=>{e.target.closest(\"a.m-item\")&&C()},!0);function x(e,t,n,o){const r=t.textContent;let c;e.onclick=async()=>{const a=n(S());try{await navigator.clipboard.writeText(a)}catch{return void window.prompt(e.title||r,a)}t.textContent=o,e.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{t.textContent=r,e.removeAttribute(\"data-copied\")},2e3)}}m(\".close-mod\").onclick=()=>b(!1),h.addEventListener(\"click\",e=>{e.target===h&&b(!1)}),f&&x(f,f.lastElementChild,e=>e.url,n.done),g&&x(g,g.lastElementChild,e=>e.text,n.copied),y&&\"function\"==typeof navigator.share&&(y.hidden=!1,y.onclick=async()=>{const{title:e,url:t,text:o}=S();try{await navigator.share({title:e,text:e,url:t})}catch(e){\"AbortError\"!==e?.name&&window.prompt(n.copy,t)}}),y?.hidden&&y.parentElement!==p&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0),p.querySelector(\".m-item:not([hidden])\")||(p.hidden=!0)}const[s,l]=await async function(e,t){const n=function(e){const t=new Uint8Array(4*e.length/5);for(let n=0,o=0;n<e.length;n+=5){let r=0;for(let t=Math.min(5,e.length-n);t;){const o=e.charCodeAt(n+--t);r=85*r+o-35-(o>60)-(o>92)}for(let e=4;e--;r>>>=8)t[o++]=r}return t}(e);if(\"function\"==typeof DecompressionStream)try{const e=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(e).json()}catch{}return JSON.parse((new TextDecoder).decode(function(e,t){const n=new Uint8Array(t);let o,r=16,c=0;function a(t){const n=r>>3,o=r%8;if(r+=t,r>8*e.length)throw Error();return(e[n]|e[n+1]<<8|e[n+2]<<16)>>>o&(1<<t)-1}function s(e){const t=[];let n=1;for(let o=1;o<=15;o++)n*=2,e.forEach((e,r)=>{e===o&&(t[n++]=r)});return()=>{let e=1;for(;void 0===t[e];){if(e>=32768)throw Error();e=2*e+a(1)}return t[e]}}function l(e,t){const n=(e>>t)-1;return n<1?e:((1<<t)+e%(1<<t)<<n)+a(n)}do{o=a(1);const e=a(2);if(!e){r=r+7&-8;let e=a(16);for(a(16);e--;)n[c++]=a(8);continue}let t,i;if(1===e)t=s(Array.from({length:288},(e,t)=>t<144?8:t<256?9:t<280?7:8)),i=s(Array(32).fill(5));else{const e=257+a(5),n=1+a(5),o=4+a(4),r=[],c=[];for(let e=0;e<o;e++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][e]]=a(3);const l=s(r);for(;c.length<e+n;){const e=l();if(e<16)c.push(e);else{const t=18===e?11+a(7):3+a(e-14);c.push(...Array(t).fill(16===e?c[c.length-1]:0))}}t=s(c.slice(0,e)),i=s(c.slice(e))}for(;;){const e=t();if(256===e)break;if(e<256)n[c++]=e;else{let t=285===e?258:3+l(e-257,2);const o=1+l(i(),1);for(;t--;)n[c]=n[c-o],c++}}}while(!o);if(c!==t)throw Error();return n}(n,t)))}(t,ASSET_SIZE),i=()=>a(n,s,l);document.body?i():document.addEventListener(\"DOMContentLoaded\",i,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:t.x??t[23]},o=document.currentScript;function r(t,e,n){return t.replace(/\\{(url|title)\\}/g,(t,o)=>{const r=\"url\"===o?e:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(t,e){const n=t.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(e.svg.replace(/\\bcurrentColor\\b/gi,e.color)),n}function a(t,e,n){const a=document,i=a.createElement(\"div\"),s=i.attachShadow({mode:\"open\"}),[l,d]=e;if(s.innerHTML=d,\"adoptedStyleSheets\"in s){const t=new CSSStyleSheet;t.replaceSync(l),s.adoptedStyleSheets=[t]}else{const t=a.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=l,s.prepend(t)}const m=t=>s.querySelector(t),h=m(\"#shareModal\"),u=m(\"#openShare\"),p=m(\".m-cp\"),f=m(\"[data-destinations]\"),g=m(\".m-slack\"),y=m(\".m-native\");i.lang=t.lang;const w=new Map,E=new Map(t.custom.map(t=>[t.id,t]));for(const t of f.querySelectorAll(\"[data-service]\")){const e=E.get(t.dataset.service);t.style.setProperty(\"--stripe\",e.color),t.firstElementChild.append(c(a,e)),w.set(t,e)}function b(){const t=f.clientWidth;if(!t)return;const e=+f.dataset.limit,n=e>0,o=f.childElementCount-Number(!!f.lastElementChild?.hidden),r=parseFloat(a.defaultView.getComputedStyle(f).columnGap),c=f.dataset.labels,i=\"show\"===c||!n&&!c?165:44,s=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(i+r))));f.style.setProperty(\"--columns\",s),f.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+r)/s-r<145),f.toggleAttribute(\"data-single\",s>1&&o%s===1)}function v(t){if(t){if(n.layouts){const t=a.defaultView.matchMedia(\"(min-width: 768px)\"),e=()=>function(t,e,o){\"auto\"===e?delete f.dataset.labels:f.dataset.labels=e,h.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?h.style.removeProperty(\"--glyph-size\"):h.style.setProperty(\"--glyph-size\",o+\"px\");const r=Array.from(f.querySelectorAll(\".m-item\")),c=t>0,i=Math.max(1,c?Math.min(t,r.length):Math.ceil(r.length/-t)),l=f.contains(s.activeElement)?s.activeElement:null;if(c)f.firstElementChild?.classList.contains(\"stack\")&&f.replaceChildren(...r);else{const e=a.createDocumentFragment(),o=-t;for(let t=0;t<r.length;t+=o){const n=a.createElement(\"div\");n.className=\"stack\",n.append(...r.slice(t,t+o)),e.append(n)}f.replaceChildren(e),n.layouts&&y?.hidden&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0)}f.dataset.limit=t,h.style.setProperty(\"--limit\",(1===i?330:60+220*i)+\"px\"),h.open&&b(),l&&s.activeElement!==l&&l.focus()}(...n.layouts[t.matches?0:1]);e(),t.addEventListener(\"change\",e),h.addEventListener(\"close\",()=>t.removeEventListener(\"change\",e),{once:!0})}h.showModal(),b();const t=new ResizeObserver(b);t.observe(f),h.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else h.close()}function S(){const t=window.location.href,e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function C(){const t=S(),{url:e,title:o,text:c}=t;for(const[t,n]of w)t.href=r(n.template,e,o);const a=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),m(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];a(\".m-\"+e,o,n)}const i={url:e,description:o},s=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),n=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(n?.trim())try{const t=new URL(n,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return t.href}catch{}}}();s&&(i.media=s),a(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",i),m(\".m-ma\")&&(m(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&a.body.contains(o)?o.before(i):a.body.append(i),function(t){const e=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let e=t.parentElement;e;e=e.parentElement)o.push(e);let r;const c=new MutationObserver(a);function a(){if(!t.isConnected)return c.disconnect(),void e.removeEventListener(\"change\",a);const i=function(){for(const t of o)for(const e of[t.dataset.theme,t.dataset.bsTheme,t.dataset.colorScheme,...t.classList]){const t=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];if(t)return t.toLowerCase()}const t=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===t||\"light\"===t?t:e.matches?\"dark\":\"light\"}();i!==r&&(r=i,(t=>{for(const[e,o]of n.changes){const n=m('[data-swap=\"'+e+'\"]');for(const e of o){const o=e[0],r=e[\"dark\"===t?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}h.open&&b()})(i))}for(const t of o)c.observe(t,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});e.addEventListener(\"change\",a),a()}(i),u.onclick=()=>{C(),v(!0),f.scrollTop=0,m(\".modal-glass\").scrollTop=0},C();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])f.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&C()},!0);function x(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const a=n(S());try{await navigator.clipboard.writeText(a)}catch{return void window.prompt(t.title||r,a)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}m(\".close-mod\").onclick=()=>v(!1),h.addEventListener(\"click\",t=>{t.target===h&&v(!1)}),p&&x(p,p.lastElementChild,t=>t.url,n.done),g&&x(g,g.lastElementChild,t=>t.text,n.copied),y&&\"function\"==typeof navigator.share&&(y.hidden=!1,y.onclick=async()=>{const{title:t,url:e,text:o}=S();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),y?.hidden&&y.parentElement!==f&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0),f.querySelector(\".m-item:not([hidden])\")||(f.hidden=!0)}const[i,s]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function a(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function i(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+a(1)}return e[t]}}function s(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+a(n)}do{o=a(1);const t=a(2);if(!t){r=r+7&-8;let t=a(16);for(a(16);t--;)n[c++]=a(8);continue}let e,l;if(1===t)e=i(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=i(Array(32).fill(5));else{const t=257+a(5),n=1+a(5),o=4+a(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=a(3);const s=i(r);for(;c.length<t+n;){const t=s();if(t<16)c.push(t);else{const e=18===t?11+a(7):3+a(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=i(c.slice(0,t)),l=i(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+s(t-257,2);const o=1+s(l(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),l=()=>a(n,i,s);document.body?l():document.addEventListener(\"DOMContentLoaded\",l,{once:!0})}","!async function(e,t){\"use strict\";const n={lang:e.a??e[0],custom:null},o=document.currentScript;function r(e,t,n){const r=document,s=r.createElement(\"div\"),c=s.attachShadow({mode:\"open\"}),[i,a]=t;if(c.innerHTML=a,\"adoptedStyleSheets\"in c){const e=new CSSStyleSheet;e.replaceSync(i),c.adoptedStyleSheets=[e]}else{const e=r.createElement(\"style\");o?.nonce&&(e.nonce=o.nonce),e.textContent=i,c.prepend(e)}const l=e=>c.querySelector(e),d=l(\"#shareModal\"),h=l(\"#openShare\"),m=l(\".m-cp\"),u=l(\"[data-destinations]\"),f=l(\".m-slack\"),p=l(\".m-native\");function g(){const e=u.clientWidth;if(!e)return;const t=+u.dataset.limit,n=t>0,o=u.childElementCount-Number(!!u.lastElementChild?.hidden),s=parseFloat(r.defaultView.getComputedStyle(u).columnGap),c=u.dataset.labels,i=\"show\"===c||!n&&!c?165:44,a=Math.max(1,Math.min(o,n?t:o,Math.floor((e+s)/(i+s))));u.style.setProperty(\"--columns\",a),u.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(e+s)/a-s<145),u.toggleAttribute(\"data-single\",a>1&&o%a===1)}function y(e){if(e){if(n.layouts){const e=r.defaultView.matchMedia(\"(min-width: 768px)\"),t=()=>function(e,t,o){\"auto\"===t?delete u.dataset.labels:u.dataset.labels=t,d.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?d.style.removeProperty(\"--glyph-size\"):d.style.setProperty(\"--glyph-size\",o+\"px\");const s=Array.from(u.querySelectorAll(\".m-item\")),i=e>0,a=Math.max(1,i?Math.min(e,s.length):Math.ceil(s.length/-e)),l=u.contains(c.activeElement)?c.activeElement:null;if(i)u.firstElementChild?.classList.contains(\"stack\")&&u.replaceChildren(...s);else{const t=r.createDocumentFragment(),o=-e;for(let e=0;e<s.length;e+=o){const n=r.createElement(\"div\");n.className=\"stack\",n.append(...s.slice(e,e+o)),t.append(n)}u.replaceChildren(t),n.layouts&&p?.hidden&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0)}u.dataset.limit=e,d.style.setProperty(\"--limit\",(1===a?330:60+220*a)+\"px\"),d.open&&g(),l&&c.activeElement!==l&&l.focus()}(...n.layouts[e.matches?0:1]);t(),e.addEventListener(\"change\",t),d.addEventListener(\"close\",()=>e.removeEventListener(\"change\",t),{once:!0})}d.showModal(),g();const e=new ResizeObserver(g);e.observe(u),d.addEventListener(\"close\",()=>e.disconnect(),{once:!0})}else d.close()}function w(){const e=function(e,t){if(!t)return e;const n=e.indexOf(\"#\"),o=n<0||4&t?\"\":e.slice(n),r=n<0?e:e.slice(0,n),s=r.indexOf(\"?\");if(s<0||!(11&t))return r+o;const c=8&t?[]:r.slice(s+1).split(\"&\").filter(e=>{const n=new URLSearchParams(e).keys().next().value||\"\";return!(1&t&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&t&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,s)+(c.length?\"?\"+c.join(\"&\"):\"\")+o}(window.location.href,n.filters),t=document.title;return{url:e,title:t,text:t?t+\" \"+e:e}}function E(){const e=w(),{url:t,title:o,text:r}=e,s=(e,t,n)=>{const o=new URL(t);o.search=new URLSearchParams(n).toString(),l(e).href=o.href};for(const[t,o,r]of n.links){const n={};for(const[t,o]of r)n[t]=e[o];s(\".m-\"+t,o,n)}l(\".m-ma\")&&(l(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(r))}s.lang=e.lang,o&&r.body.contains(o)?o.before(s):r.body.append(s),function(e){const t=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let t=e.parentElement;t;t=t.parentElement)o.push(t);let r;const s=new MutationObserver(c);function c(){if(!e.isConnected)return s.disconnect(),void t.removeEventListener(\"change\",c);const i=function(){for(const e of o)for(const t of[e.dataset.theme,e.dataset.bsTheme,e.dataset.colorScheme,...e.classList]){const e=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(t)?.[1];if(e)return e.toLowerCase()}const e=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===e||\"light\"===e?e:t.matches?\"dark\":\"light\"}();i!==r&&(r=i,(e=>{for(const[t,o]of n.changes){const n=l('[data-swap=\"'+t+'\"]');for(const t of o){const o=t[0],r=t[\"dark\"===e?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}d.open&&g()})(i))}for(const e of o)s.observe(e,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});t.addEventListener(\"change\",c),c()}(s),h.onclick=()=>{E(),y(!0),u.scrollTop=0,l(\".modal-glass\").scrollTop=0},E();for(const e of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])u.addEventListener(e,e=>{e.target.closest(\"a.m-item\")&&E()},!0);function b(e,t,n,o){const r=t.textContent;let s;e.onclick=async()=>{const c=n(w());try{await navigator.clipboard.writeText(c)}catch{return void window.prompt(e.title||r,c)}t.textContent=o,e.setAttribute(\"data-copied\",\"\"),clearTimeout(s),s=setTimeout(()=>{t.textContent=r,e.removeAttribute(\"data-copied\")},2e3)}}l(\".close-mod\").onclick=()=>y(!1),d.addEventListener(\"click\",e=>{e.target===d&&y(!1)}),m&&b(m,m.lastElementChild,e=>e.url,n.done),f&&b(f,f.lastElementChild,e=>e.text,n.copied),p&&\"function\"==typeof navigator.share&&(p.hidden=!1,p.onclick=async()=>{const{title:e,url:t,text:o}=w();try{await navigator.share({title:e,text:e,url:t})}catch(e){\"AbortError\"!==e?.name&&window.prompt(n.copy,t)}}),p?.hidden&&p.parentElement!==u&&1===p.parentElement.childElementCount&&(p.parentElement.hidden=!0),u.querySelector(\".m-item:not([hidden])\")||(u.hidden=!0)}const[s,c]=await async function(e,t){const n=function(e){const t=new Uint8Array(4*e.length/5);for(let n=0,o=0;n<e.length;n+=5){let r=0;for(let t=Math.min(5,e.length-n);t;){const o=e.charCodeAt(n+--t);r=85*r+o-35-(o>60)-(o>92)}for(let e=4;e--;r>>>=8)t[o++]=r}return t}(e);if(\"function\"==typeof DecompressionStream)try{const e=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(e).json()}catch{}return JSON.parse((new TextDecoder).decode(function(e,t){const n=new Uint8Array(t);let o,r=16,s=0;function c(t){const n=r>>3,o=r%8;if(r+=t,r>8*e.length)throw Error();return(e[n]|e[n+1]<<8|e[n+2]<<16)>>>o&(1<<t)-1}function i(e){const t=[];let n=1;for(let o=1;o<=15;o++)n*=2,e.forEach((e,r)=>{e===o&&(t[n++]=r)});return()=>{let e=1;for(;void 0===t[e];){if(e>=32768)throw Error();e=2*e+c(1)}return t[e]}}function a(e,t){const n=(e>>t)-1;return n<1?e:((1<<t)+e%(1<<t)<<n)+c(n)}do{o=c(1);const e=c(2);if(!e){r=r+7&-8;let e=c(16);for(c(16);e--;)n[s++]=c(8);continue}let t,l;if(1===e)t=i(Array.from({length:288},(e,t)=>t<144?8:t<256?9:t<280?7:8)),l=i(Array(32).fill(5));else{const e=257+c(5),n=1+c(5),o=4+c(4),r=[],s=[];for(let e=0;e<o;e++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][e]]=c(3);const a=i(r);for(;s.length<e+n;){const e=a();if(e<16)s.push(e);else{const t=18===e?11+c(7):3+c(e-14);s.push(...Array(t).fill(16===e?s[s.length-1]:0))}}t=i(s.slice(0,e)),l=i(s.slice(e))}for(;;){const e=t();if(256===e)break;if(e<256)n[s++]=e;else{let t=285===e?258:3+a(e-257,2);const o=1+a(l(),1);for(;t--;)n[s]=n[s-o],s++}}}while(!o);if(s!==t)throw Error();return n}(n,t)))}(t,ASSET_SIZE),i=()=>r(n,s,c);document.body?i():document.addEventListener(\"DOMContentLoaded\",i,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:null},o=document.currentScript;function r(t,e){if(!e)return t;const n=t.indexOf(\"#\"),o=n<0||4&e?\"\":t.slice(n),r=n<0?t:t.slice(0,n),i=r.indexOf(\"?\");if(i<0||!(11&e))return r+o;const c=8&e?[]:r.slice(i+1).split(\"&\").filter(t=>{const n=new URLSearchParams(t).keys().next().value||\"\";return!(1&e&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&e&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,i)+(c.length?\"?\"+c.join(\"&\"):\"\")+o}function i(t,e,n){const i=document,c=i.createElement(\"div\"),a=c.attachShadow({mode:\"open\"}),[s,l]=e;if(a.innerHTML=l,\"adoptedStyleSheets\"in a){const t=new CSSStyleSheet;t.replaceSync(s),a.adoptedStyleSheets=[t]}else{const t=i.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=s,a.prepend(t)}const d=t=>a.querySelector(t),m=d(\"#shareModal\"),h=d(\"#openShare\"),u=d(\".m-cp\"),f=d(\"[data-destinations]\"),p=d(\".m-slack\"),g=d(\".m-native\");function y(){const t=f.clientWidth;if(!t)return;const e=+f.dataset.limit,n=e>0,o=f.childElementCount-Number(!!f.lastElementChild?.hidden),r=parseFloat(i.defaultView.getComputedStyle(f).columnGap),c=f.dataset.labels,a=\"show\"===c||!n&&!c?165:44,s=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(a+r))));f.style.setProperty(\"--columns\",s),f.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+r)/s-r<145),f.toggleAttribute(\"data-single\",s>1&&o%s===1)}function w(t){if(t){if(n.layouts){const t=i.defaultView.matchMedia(\"(min-width: 768px)\"),e=()=>function(t,e,o){\"auto\"===e?delete f.dataset.labels:f.dataset.labels=e,m.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?m.style.removeProperty(\"--glyph-size\"):m.style.setProperty(\"--glyph-size\",o+\"px\");const r=Array.from(f.querySelectorAll(\".m-item\")),c=t>0,s=Math.max(1,c?Math.min(t,r.length):Math.ceil(r.length/-t)),l=f.contains(a.activeElement)?a.activeElement:null;if(c)f.firstElementChild?.classList.contains(\"stack\")&&f.replaceChildren(...r);else{const e=i.createDocumentFragment(),o=-t;for(let t=0;t<r.length;t+=o){const n=i.createElement(\"div\");n.className=\"stack\",n.append(...r.slice(t,t+o)),e.append(n)}f.replaceChildren(e),n.layouts&&g?.hidden&&1===g.parentElement.childElementCount&&(g.parentElement.hidden=!0)}f.dataset.limit=t,m.style.setProperty(\"--limit\",(1===s?330:60+220*s)+\"px\"),m.open&&y(),l&&a.activeElement!==l&&l.focus()}(...n.layouts[t.matches?0:1]);e(),t.addEventListener(\"change\",e),m.addEventListener(\"close\",()=>t.removeEventListener(\"change\",e),{once:!0})}m.showModal(),y();const t=new ResizeObserver(y);t.observe(f),m.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else m.close()}function E(){const t=r(window.location.href,n.filters),e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function b(){const t=E(),{url:e,title:o,text:i}=t,c=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),d(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];c(\".m-\"+e,o,n)}const a={url:e,description:o},s=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),o=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(o?.trim())try{const t=new URL(o,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return r(t.href,n.filters)}catch{}}}();s&&(a.media=s),c(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",a),d(\".m-ma\")&&(d(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(i))}c.lang=t.lang,o&&i.body.contains(o)?o.before(c):i.body.append(c),function(t){const e=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let e=t.parentElement;e;e=e.parentElement)o.push(e);let r;const i=new MutationObserver(c);function c(){if(!t.isConnected)return i.disconnect(),void e.removeEventListener(\"change\",c);const a=function(){for(const t of o)for(const e of[t.dataset.theme,t.dataset.bsTheme,t.dataset.colorScheme,...t.classList]){const t=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];if(t)return t.toLowerCase()}const t=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===t||\"light\"===t?t:e.matches?\"dark\":\"light\"}();a!==r&&(r=a,(t=>{for(const[e,o]of n.changes){const n=d('[data-swap=\"'+e+'\"]');for(const e of o){const o=e[0],r=e[\"dark\"===t?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}m.open&&y()})(a))}for(const t of o)i.observe(t,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});e.addEventListener(\"change\",c),c()}(c),h.onclick=()=>{b(),w(!0),f.scrollTop=0,d(\".modal-glass\").scrollTop=0},b();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])f.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&b()},!0);function S(t,e,n,o){const r=e.textContent;let i;t.onclick=async()=>{const c=n(E());try{await navigator.clipboard.writeText(c)}catch{return void window.prompt(t.title||r,c)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(i),i=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}d(\".close-mod\").onclick=()=>w(!1),m.addEventListener(\"click\",t=>{t.target===m&&w(!1)}),u&&S(u,u.lastElementChild,t=>t.url,n.done),p&&S(p,p.lastElementChild,t=>t.text,n.copied),g&&\"function\"==typeof navigator.share&&(g.hidden=!1,g.onclick=async()=>{const{title:t,url:e,text:o}=E();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),g?.hidden&&g.parentElement!==f&&1===g.parentElement.childElementCount&&(g.parentElement.hidden=!0),f.querySelector(\".m-item:not([hidden])\")||(f.hidden=!0)}const[c,a]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,i=0;function c(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function a(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+c(1)}return e[t]}}function s(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+c(n)}do{o=c(1);const t=c(2);if(!t){r=r+7&-8;let t=c(16);for(c(16);t--;)n[i++]=c(8);continue}let e,l;if(1===t)e=a(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=a(Array(32).fill(5));else{const t=257+c(5),n=1+c(5),o=4+c(4),r=[],i=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=c(3);const s=a(r);for(;i.length<t+n;){const t=s();if(t<16)i.push(t);else{const e=18===t?11+c(7):3+c(t-14);i.push(...Array(e).fill(16===t?i[i.length-1]:0))}}e=a(i.slice(0,t)),l=a(i.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[i++]=t;else{let e=285===t?258:3+s(t-257,2);const o=1+s(l(),1);for(;e--;)n[i]=n[i-o],i++}}}while(!o);if(i!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),s=()=>i(n,c,a);document.body?s():document.addEventListener(\"DOMContentLoaded\",s,{once:!0})}","!async function(e,t){\"use strict\";const n={lang:e.a??e[0],custom:e.x??e[23]},o=document.currentScript;function r(e,t,n){return e.replace(/\\{(url|title)\\}/g,(e,o)=>{const r=\"url\"===o?t:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(e,t){const n=e.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(t.svg.replace(/\\bcurrentColor\\b/gi,t.color)),n}function s(e,t,n){const s=document,i=s.createElement(\"div\"),a=i.attachShadow({mode:\"open\"}),[l,d]=t;if(a.innerHTML=d,\"adoptedStyleSheets\"in a){const e=new CSSStyleSheet;e.replaceSync(l),a.adoptedStyleSheets=[e]}else{const e=s.createElement(\"style\");o?.nonce&&(e.nonce=o.nonce),e.textContent=l,a.prepend(e)}const m=e=>a.querySelector(e),h=m(\"#shareModal\"),u=m(\"#openShare\"),f=m(\".m-cp\"),p=m(\"[data-destinations]\"),g=m(\".m-slack\"),y=m(\".m-native\");i.lang=e.lang;const w=new Map,E=new Map(e.custom.map(e=>[e.id,e]));for(const e of p.querySelectorAll(\"[data-service]\")){const t=E.get(e.dataset.service);e.style.setProperty(\"--stripe\",t.color),e.firstElementChild.append(c(s,t)),w.set(e,t)}function v(){const e=p.clientWidth;if(!e)return;const t=+p.dataset.limit,n=t>0,o=p.childElementCount-Number(!!p.lastElementChild?.hidden),r=parseFloat(s.defaultView.getComputedStyle(p).columnGap),c=p.dataset.labels,i=\"show\"===c||!n&&!c?165:44,a=Math.max(1,Math.min(o,n?t:o,Math.floor((e+r)/(i+r))));p.style.setProperty(\"--columns\",a),p.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(e+r)/a-r<145),p.toggleAttribute(\"data-single\",a>1&&o%a===1)}function b(e){if(e){if(n.layouts){const e=s.defaultView.matchMedia(\"(min-width: 768px)\"),t=()=>function(e,t,o){\"auto\"===t?delete p.dataset.labels:p.dataset.labels=t,h.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?h.style.removeProperty(\"--glyph-size\"):h.style.setProperty(\"--glyph-size\",o+\"px\");const r=Array.from(p.querySelectorAll(\".m-item\")),c=e>0,i=Math.max(1,c?Math.min(e,r.length):Math.ceil(r.length/-e)),l=p.contains(a.activeElement)?a.activeElement:null;if(c)p.firstElementChild?.classList.contains(\"stack\")&&p.replaceChildren(...r);else{const t=s.createDocumentFragment(),o=-e;for(let e=0;e<r.length;e+=o){const n=s.createElement(\"div\");n.className=\"stack\",n.append(...r.slice(e,e+o)),t.append(n)}p.replaceChildren(t),n.layouts&&y?.hidden&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0)}p.dataset.limit=e,h.style.setProperty(\"--limit\",(1===i?330:60+220*i)+\"px\"),h.open&&v(),l&&a.activeElement!==l&&l.focus()}(...n.layouts[e.matches?0:1]);t(),e.addEventListener(\"change\",t),h.addEventListener(\"close\",()=>e.removeEventListener(\"change\",t),{once:!0})}h.showModal(),v();const e=new ResizeObserver(v);e.observe(p),h.addEventListener(\"close\",()=>e.disconnect(),{once:!0})}else h.close()}function S(){const e=function(e,t){if(!t)return e;const n=e.indexOf(\"#\"),o=n<0||4&t?\"\":e.slice(n),r=n<0?e:e.slice(0,n),c=r.indexOf(\"?\");if(c<0||!(11&t))return r+o;const s=8&t?[]:r.slice(c+1).split(\"&\").filter(e=>{const n=new URLSearchParams(e).keys().next().value||\"\";return!(1&t&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&t&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,c)+(s.length?\"?\"+s.join(\"&\"):\"\")+o}(window.location.href,n.filters),t=document.title;return{url:e,title:t,text:t?t+\" \"+e:e}}function C(){const e=S(),{url:t,title:o,text:c}=e;for(const[e,n]of w)e.href=r(n.template,t,o);const s=(e,t,n)=>{const o=new URL(t);o.search=new URLSearchParams(n).toString(),m(e).href=o.href};for(const[t,o,r]of n.links){const n={};for(const[t,o]of r)n[t]=e[o];s(\".m-\"+t,o,n)}m(\".m-ma\")&&(m(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&s.body.contains(o)?o.before(i):s.body.append(i),function(e){const t=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let t=e.parentElement;t;t=t.parentElement)o.push(t);let r;const c=new MutationObserver(s);function s(){if(!e.isConnected)return c.disconnect(),void t.removeEventListener(\"change\",s);const i=function(){for(const e of o)for(const t of[e.dataset.theme,e.dataset.bsTheme,e.dataset.colorScheme,...e.classList]){const e=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(t)?.[1];if(e)return e.toLowerCase()}const e=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===e||\"light\"===e?e:t.matches?\"dark\":\"light\"}();i!==r&&(r=i,(e=>{for(const[t,o]of n.changes){const n=m('[data-swap=\"'+t+'\"]');for(const t of o){const o=t[0],r=t[\"dark\"===e?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}h.open&&v()})(i))}for(const e of o)c.observe(e,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});t.addEventListener(\"change\",s),s()}(i),u.onclick=()=>{C(),b(!0),p.scrollTop=0,m(\".modal-glass\").scrollTop=0},C();for(const e of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])p.addEventListener(e,e=>{e.target.closest(\"a.m-item\")&&C()},!0);function k(e,t,n,o){const r=t.textContent;let c;e.onclick=async()=>{const s=n(S());try{await navigator.clipboard.writeText(s)}catch{return void window.prompt(e.title||r,s)}t.textContent=o,e.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{t.textContent=r,e.removeAttribute(\"data-copied\")},2e3)}}m(\".close-mod\").onclick=()=>b(!1),h.addEventListener(\"click\",e=>{e.target===h&&b(!1)}),f&&k(f,f.lastElementChild,e=>e.url,n.done),g&&k(g,g.lastElementChild,e=>e.text,n.copied),y&&\"function\"==typeof navigator.share&&(y.hidden=!1,y.onclick=async()=>{const{title:e,url:t,text:o}=S();try{await navigator.share({title:e,text:e,url:t})}catch(e){\"AbortError\"!==e?.name&&window.prompt(n.copy,t)}}),y?.hidden&&y.parentElement!==p&&1===y.parentElement.childElementCount&&(y.parentElement.hidden=!0),p.querySelector(\".m-item:not([hidden])\")||(p.hidden=!0)}const[i,a]=await async function(e,t){const n=function(e){const t=new Uint8Array(4*e.length/5);for(let n=0,o=0;n<e.length;n+=5){let r=0;for(let t=Math.min(5,e.length-n);t;){const o=e.charCodeAt(n+--t);r=85*r+o-35-(o>60)-(o>92)}for(let e=4;e--;r>>>=8)t[o++]=r}return t}(e);if(\"function\"==typeof DecompressionStream)try{const e=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(e).json()}catch{}return JSON.parse((new TextDecoder).decode(function(e,t){const n=new Uint8Array(t);let o,r=16,c=0;function s(t){const n=r>>3,o=r%8;if(r+=t,r>8*e.length)throw Error();return(e[n]|e[n+1]<<8|e[n+2]<<16)>>>o&(1<<t)-1}function i(e){const t=[];let n=1;for(let o=1;o<=15;o++)n*=2,e.forEach((e,r)=>{e===o&&(t[n++]=r)});return()=>{let e=1;for(;void 0===t[e];){if(e>=32768)throw Error();e=2*e+s(1)}return t[e]}}function a(e,t){const n=(e>>t)-1;return n<1?e:((1<<t)+e%(1<<t)<<n)+s(n)}do{o=s(1);const e=s(2);if(!e){r=r+7&-8;let e=s(16);for(s(16);e--;)n[c++]=s(8);continue}let t,l;if(1===e)t=i(Array.from({length:288},(e,t)=>t<144?8:t<256?9:t<280?7:8)),l=i(Array(32).fill(5));else{const e=257+s(5),n=1+s(5),o=4+s(4),r=[],c=[];for(let e=0;e<o;e++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][e]]=s(3);const a=i(r);for(;c.length<e+n;){const e=a();if(e<16)c.push(e);else{const t=18===e?11+s(7):3+s(e-14);c.push(...Array(t).fill(16===e?c[c.length-1]:0))}}t=i(c.slice(0,e)),l=i(c.slice(e))}for(;;){const e=t();if(256===e)break;if(e<256)n[c++]=e;else{let t=285===e?258:3+a(e-257,2);const o=1+a(l(),1);for(;t--;)n[c]=n[c-o],c++}}}while(!o);if(c!==t)throw Error();return n}(n,t)))}(t,ASSET_SIZE),l=()=>s(n,i,a);document.body?l():document.addEventListener(\"DOMContentLoaded\",l,{once:!0})}","!async function(t,e){\"use strict\";const n={lang:t.a??t[0],custom:t.x??t[23]},o=document.currentScript;function r(t,e,n){return t.replace(/\\{(url|title)\\}/g,(t,o)=>{const r=\"url\"===o?e:n;return encodeURIComponent(r.toWellFormed?r.toWellFormed():r)})}function c(t,e){const n=t.createElement(\"img\");return n.alt=\"\",n.width=n.height=16,n.src=\"data:image/svg+xml;charset=utf-8,\"+encodeURIComponent(e.svg.replace(/\\bcurrentColor\\b/gi,e.color)),n}function i(t,e){if(!e)return t;const n=t.indexOf(\"#\"),o=n<0||4&e?\"\":t.slice(n),r=n<0?t:t.slice(0,n),c=r.indexOf(\"?\");if(c<0||!(11&e))return r+o;const i=8&e?[]:r.slice(c+1).split(\"&\").filter(t=>{const n=new URLSearchParams(t).keys().next().value||\"\";return!(1&e&&/^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(n)||2&e&&/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(n))});return r.slice(0,c)+(i.length?\"?\"+i.join(\"&\"):\"\")+o}function s(t,e,n){const s=document,a=s.createElement(\"div\"),l=a.attachShadow({mode:\"open\"}),[d,m]=e;if(l.innerHTML=m,\"adoptedStyleSheets\"in l){const t=new CSSStyleSheet;t.replaceSync(d),l.adoptedStyleSheets=[t]}else{const t=s.createElement(\"style\");o?.nonce&&(t.nonce=o.nonce),t.textContent=d,l.prepend(t)}const h=t=>l.querySelector(t),u=h(\"#shareModal\"),f=h(\"#openShare\"),p=h(\".m-cp\"),g=h(\"[data-destinations]\"),y=h(\".m-slack\"),w=h(\".m-native\");a.lang=t.lang;const E=new Map,b=new Map(t.custom.map(t=>[t.id,t]));for(const t of g.querySelectorAll(\"[data-service]\")){const e=b.get(t.dataset.service);t.style.setProperty(\"--stripe\",e.color),t.firstElementChild.append(c(s,e)),E.set(t,e)}function v(){const t=g.clientWidth;if(!t)return;const e=+g.dataset.limit,n=e>0,o=g.childElementCount-Number(!!g.lastElementChild?.hidden),r=parseFloat(s.defaultView.getComputedStyle(g).columnGap),c=g.dataset.labels,i=\"show\"===c||!n&&!c?165:44,a=Math.max(1,Math.min(o,n?e:o,Math.floor((t+r)/(i+r))));g.style.setProperty(\"--columns\",a),g.toggleAttribute(\"data-tight\",\"hide\"===c||!c&&(t+r)/a-r<145),g.toggleAttribute(\"data-single\",a>1&&o%a===1)}function S(t){if(t){if(n.layouts){const t=s.defaultView.matchMedia(\"(min-width: 768px)\"),e=()=>function(t,e,o){\"auto\"===e?delete g.dataset.labels:g.dataset.labels=e,u.toggleAttribute(\"data-scaled\",\"16\"!==o),\"16\"===o?u.style.removeProperty(\"--glyph-size\"):u.style.setProperty(\"--glyph-size\",o+\"px\");const r=Array.from(g.querySelectorAll(\".m-item\")),c=t>0,i=Math.max(1,c?Math.min(t,r.length):Math.ceil(r.length/-t)),a=g.contains(l.activeElement)?l.activeElement:null;if(c)g.firstElementChild?.classList.contains(\"stack\")&&g.replaceChildren(...r);else{const e=s.createDocumentFragment(),o=-t;for(let t=0;t<r.length;t+=o){const n=s.createElement(\"div\");n.className=\"stack\",n.append(...r.slice(t,t+o)),e.append(n)}g.replaceChildren(e),n.layouts&&w?.hidden&&1===w.parentElement.childElementCount&&(w.parentElement.hidden=!0)}g.dataset.limit=t,u.style.setProperty(\"--limit\",(1===i?330:60+220*i)+\"px\"),u.open&&v(),a&&l.activeElement!==a&&a.focus()}(...n.layouts[t.matches?0:1]);e(),t.addEventListener(\"change\",e),u.addEventListener(\"close\",()=>t.removeEventListener(\"change\",e),{once:!0})}u.showModal(),v();const t=new ResizeObserver(v);t.observe(g),u.addEventListener(\"close\",()=>t.disconnect(),{once:!0})}else u.close()}function k(){const t=i(window.location.href,n.filters),e=document.title;return{url:t,title:e,text:e?e+\" \"+t:t}}function C(){const t=k(),{url:e,title:o,text:c}=t;for(const[t,n]of E)t.href=r(n.template,e,o);const s=(t,e,n)=>{const o=new URL(e);o.search=new URLSearchParams(n).toString(),h(t).href=o.href};for(const[e,o,r]of n.links){const n={};for(const[e,o]of r)n[e]=t[o];s(\".m-\"+e,o,n)}const a={url:e,description:o},l=function(){for(const t of['meta[property=\"og:image\"]','meta[name=\"twitter:image\"]','link[rel=\"image_src\"]',\"img[data-pin-media]:not([data-pin-nopin])\",\"article img:not([data-pin-nopin]), main img:not([data-pin-nopin])\"]){const e=document.querySelector(t),o=e?.content||e?.href||e?.dataset.pinMedia||e?.currentSrc||e?.getAttribute(\"src\");if(o?.trim())try{const t=new URL(o,document.baseURI);if(\"https:\"===t.protocol||\"http:\"===t.protocol)return i(t.href,n.filters)}catch{}}}();l&&(a.media=l),s(\".m-pin\",\"https://www.pinterest.com/pin/create/button/\",a),h(\".m-ma\")&&(h(\".m-ma\").href=\"https://share.joinmastodon.org/#text=\"+encodeURIComponent(c))}o&&s.body.contains(o)?o.before(a):s.body.append(a),function(t){const e=matchMedia(\"(prefers-color-scheme: dark)\"),o=[];for(let e=t.parentElement;e;e=e.parentElement)o.push(e);let r;const c=new MutationObserver(i);function i(){if(!t.isConnected)return c.disconnect(),void e.removeEventListener(\"change\",i);const s=function(){for(const t of o)for(const e of[t.dataset.theme,t.dataset.bsTheme,t.dataset.colorScheme,...t.classList]){const t=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(e)?.[1];if(t)return t.toLowerCase()}const t=getComputedStyle(o[0]).colorScheme.replace(/\\bonly\\b/g,\"\").trim();return\"dark\"===t||\"light\"===t?t:e.matches?\"dark\":\"light\"}();s!==r&&(r=s,(t=>{for(const[e,o]of n.changes){const n=h('[data-swap=\"'+e+'\"]');for(const e of o){const o=e[0],r=e[\"dark\"===t?1:2];\"hidden\"===o||o.startsWith(\"data-\")?null===r?n.removeAttribute(o):n.setAttribute(o,r):n.style.setProperty(o,r)}}u.open&&v()})(s))}for(const t of o)c.observe(t,{childList:!0,attributes:!0,attributeFilter:[\"class\",\"data-theme\",\"data-bs-theme\",\"data-color-scheme\",\"style\"]});e.addEventListener(\"change\",i),i()}(a),f.onclick=()=>{C(),S(!0),g.scrollTop=0,h(\".modal-glass\").scrollTop=0},C();for(const t of[\"click\",\"pointerdown\",\"contextmenu\",\"auxclick\"])g.addEventListener(t,t=>{t.target.closest(\"a.m-item\")&&C()},!0);function x(t,e,n,o){const r=e.textContent;let c;t.onclick=async()=>{const i=n(k());try{await navigator.clipboard.writeText(i)}catch{return void window.prompt(t.title||r,i)}e.textContent=o,t.setAttribute(\"data-copied\",\"\"),clearTimeout(c),c=setTimeout(()=>{e.textContent=r,t.removeAttribute(\"data-copied\")},2e3)}}h(\".close-mod\").onclick=()=>S(!1),u.addEventListener(\"click\",t=>{t.target===u&&S(!1)}),p&&x(p,p.lastElementChild,t=>t.url,n.done),y&&x(y,y.lastElementChild,t=>t.text,n.copied),w&&\"function\"==typeof navigator.share&&(w.hidden=!1,w.onclick=async()=>{const{title:t,url:e,text:o}=k();try{await navigator.share({title:t,text:t,url:e})}catch(t){\"AbortError\"!==t?.name&&window.prompt(n.copy,e)}}),w?.hidden&&w.parentElement!==g&&1===w.parentElement.childElementCount&&(w.parentElement.hidden=!0),g.querySelector(\".m-item:not([hidden])\")||(g.hidden=!0)}const[a,l]=await async function(t,e){const n=function(t){const e=new Uint8Array(4*t.length/5);for(let n=0,o=0;n<t.length;n+=5){let r=0;for(let e=Math.min(5,t.length-n);e;){const o=t.charCodeAt(n+--e);r=85*r+o-35-(o>60)-(o>92)}for(let t=4;t--;r>>>=8)e[o++]=r}return e}(t);if(\"function\"==typeof DecompressionStream)try{const t=new Blob([n]).stream().pipeThrough(new DecompressionStream(\"deflate\"));return await new Response(t).json()}catch{}return JSON.parse((new TextDecoder).decode(function(t,e){const n=new Uint8Array(e);let o,r=16,c=0;function i(e){const n=r>>3,o=r%8;if(r+=e,r>8*t.length)throw Error();return(t[n]|t[n+1]<<8|t[n+2]<<16)>>>o&(1<<e)-1}function s(t){const e=[];let n=1;for(let o=1;o<=15;o++)n*=2,t.forEach((t,r)=>{t===o&&(e[n++]=r)});return()=>{let t=1;for(;void 0===e[t];){if(t>=32768)throw Error();t=2*t+i(1)}return e[t]}}function a(t,e){const n=(t>>e)-1;return n<1?t:((1<<e)+t%(1<<e)<<n)+i(n)}do{o=i(1);const t=i(2);if(!t){r=r+7&-8;let t=i(16);for(i(16);t--;)n[c++]=i(8);continue}let e,l;if(1===t)e=s(Array.from({length:288},(t,e)=>e<144?8:e<256?9:e<280?7:8)),l=s(Array(32).fill(5));else{const t=257+i(5),n=1+i(5),o=4+i(4),r=[],c=[];for(let t=0;t<o;t++)r[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][t]]=i(3);const a=s(r);for(;c.length<t+n;){const t=a();if(t<16)c.push(t);else{const e=18===t?11+i(7):3+i(t-14);c.push(...Array(e).fill(16===t?c[c.length-1]:0))}}e=s(c.slice(0,t)),l=s(c.slice(t))}for(;;){const t=e();if(256===t)break;if(t<256)n[c++]=t;else{let e=285===t?258:3+a(t-257,2);const o=1+a(l(),1);for(;e--;)n[c]=n[c-o],c++}}}while(!o);if(c!==e)throw Error();return n}(n,e)))}(e,ASSET_SIZE),d=()=>s(n,a,l);document.body?d():document.addEventListener(\"DOMContentLoaded\",d,{once:!0})}"]}, icons={"info":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M18.5 10a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM10 9v5M10 6v.2\"/></svg>","circle-help":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M18.5 10a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0M7 7.6C7 4 13 4 13 7.4c0 2.8-3 2-3 4.5M10 15h.05\"/></svg>","shield-check":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 1.5Q6 4 3 4v5q0 6 7 9.5Q17 15 17 9V4q-3 0-7-2.5ZM6.8 9.8l2.1 2.1 4.5-4.6\"/></svg>","code-xml":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 5 1.5 10 6 15M14 5l4.5 5-4.5 5M12 2.5l-4 15\"/></svg>","file-code-2":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M16 9V6l-4.5-4.5H4v17h12v-2M11.5 2v4h4M10 9l-3 3 3 3M14 9l3 3-3 3\"/></svg>","ellipsis":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 10h.2M10 10h.2M17 10h.2\"/></svg>","forward":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M1.5 17Q2 6.5 11 6V2l7.5 7-7.5 7v-4.5q-5-.2-9.5 5.5Z\"/></svg>","link-2":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7.5 6H6a4 4 0 1 0 0 8h1.5M12.5 6H14a4 4 0 1 1 0 8h-1.5M6.5 10h7\"/></svg>","folders":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 12V4h6l2 2h6v2M4 9h14l-2 8H2l2-8Z\"/></svg>","save":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 2h10l4 4v12H3zM6 2v6h7V3M6 18v-6h8v6\"/></svg>","plus":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 10h14M10 3v14\"/></svg>","pencil":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 18l1-5L14.5 1.5l4 4L7 17zM12 4l4 4\"/></svg>","trash-2":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2.5 5h15M7 5V2h6v3M4.5 5l1 13h9l1-13M8.5 8.5v6M11.5 8.5v6\"/></svg>","upload":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2.5 12v5.5h15V12M10 13V2M5.5 6.5 10 2l4.5 4.5\"/></svg>","share-2":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 10 15 4M5 10l10 6M7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 4a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0\"/></svg>","layers":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M1.5 6 10 2l8.5 4-8.5 4zM1.5 10l8.5 4 8.5-4M1.5 14l8.5 4 8.5-4\"/></svg>","message-circle":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 2a8 7.5 0 1 1-3.5 14.2L2 18l1.3-4.3A8 7.5 0 0 1 10 2Z\"/></svg>","mouse-pointer-2":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2.5 2.5 18 9l-6.5 2.5L9 18z\"/></svg>","arrow-up":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 17V3M4 9l6-6 6 6\"/></svg>","arrow-down":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 3v14M4 11l6 6 6-6\"/></svg>","chevron-down":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 7l6 6 6-6\"/></svg>","download":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 13v4.5h16V13M10 2v11M5 8l5 5 5-5\"/></svg>","file-up":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M16.5 17.5H3.5v-15H12L16.5 7zM12 3v4h4M10 15V8.5M7 11.5l3-3 3 3\"/></svg>","grip-vertical":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 4h.1M7 10h.1M7 16h.1M13 4h.1M13 10h.1M13 16h.1\"/></svg>","monitor":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 3h16v11H2zM10 14v3M6.5 17h7\"/></svg>","smartphone":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 1.5h8q1 0 1 1v15q0 1-1 1H6q-1 0-1-1v-15q0-1 1-1ZM9.5 15.5h1\"/></svg>","rotate-ccw":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 3v5h5M2.5 8A7.6 7.6 0 1 1 3 13\"/></svg>","copy":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 7h11v11H7zM13 4V2H2v11h2\"/></svg>","check":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2.5 10l5 5 10-10\"/></svg>","sun":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M14 10a4 4 0 1 1-8 0 4 4 0 1 1 8 0M10 1v2M10 17v2M1 10h2M17 10h2M3.5 3.5l1.5 1.5M15 15l1.5 1.5M3.5 16.5 5 15M15 5l1.5-1.5\"/></svg>","moon":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M17.8 12.5A8 8 0 0 1 7.5 2.2a8.1 8.1 0 1 0 10.3 10.3Z\"/></svg>","x":"<svg aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 4l12 12M4 16 16 4\"/></svg>"};
function serviceURL(template, url, title) {
  return template.replace(/\{(url|title)\}/g, (_, key) => {
    const value = key === "url" ? url : title;
    return encodeURIComponent(value.toWellFormed ? value.toWellFormed() : value);
  });
}
function serviceLogo(doc, service) {
  const img = doc.createElement("img");
  img.alt = "";
  img.width = img.height = 16;
  // Keep the SVG isolated from the HTML document by loading it as an image.
  img.src = "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(service.svg.replace(/\bcurrentColor\b/gi, service.color));
  return img;
}

// Keep the original encoding, order and duplicate keys of parameters we retain.
function shareAddress(raw, filters) {
  if (!filters) return raw;
  const hash = raw.indexOf("#");
  const fragment = hash < 0 || (filters & 4) ? "" : raw.slice(hash);
  const base = hash < 0 ? raw : raw.slice(0, hash);
  const query = base.indexOf("?");
  if (query < 0 || !(filters & 11)) return base + fragment;
  const kept = filters & 8 ? [] : base.slice(query + 1).split("&").filter(pair => {
    const key = new URLSearchParams(pair).keys().next().value || "";
    if ((filters & 1) && /^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(key)) return false;
    return !(filters & 2) || !/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(key);
  });
  return base.slice(0, query) + (kept.length ? "?" + kept.join("&") : "") + fragment;
}

function launcherImage(doc,config){
  const img=doc.createElement("img");
  img.alt="";
  img.src=config.buttonImage.startsWith("data:image/png;base64,")?config.buttonImage:
    "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(config.buttonImage.replace(/\bcurrentColor\b/gi,config.ink));
  return img;
}

function paintButton(open,c) {
    const symbol=open.querySelector("[data-icon]");
    if(c.icon==="custom")symbol.replaceChildren(launcherImage(open.ownerDocument,c));
    else symbol.textContent=c.icon;
    open.parentElement.style.justifyContent=c.align;
    open.dataset.style=c.style;
    open.dataset.size=c.size;
    open.style.maxWidth=c.width+"px";
    open.style.setProperty("--corner",c.radius+"px");
    open.style.setProperty("--accent",c.accent);
    open.style.setProperty("--second",c.second);
    open.style.setProperty("--outline",c.outline);
    open.style.setProperty("--ink",c.ink);
    open.style.setProperty("--fill",c.fill);
    const shadows={none:"none",soft:"0 3px 9px #0003",medium:"0 8px 24px #0005",strong:"0 15px 40px #0008"};
    if(c.hover!=="none")open.dataset.hover=c.hover;
    else delete open.dataset.hover;
    if(c.buttonShadow!=="none")open.style.setProperty("--shadow",shadows[c.buttonShadow]);
    else open.style.removeProperty("--shadow");
    open.querySelector(".btn-glow").style.animation=!c.animate&&c.hover!=="glow"?"none":"";
}

function paintDialog(modal,grid,c,mode) {
    modal.dataset.theme=mode;
    delete grid.dataset.mono;
    delete grid.dataset.gray;
    delete grid.dataset.plate;
    grid.style.removeProperty("--mono");
    const shadows={none:"none",soft:"0 3px 9px #0003",medium:"0 8px 24px #0005",strong:"0 15px 40px #0008"};
    const inkFor=hex=>{
      const light=hex.slice(1).match(/../g).reduce((sum,pair,i)=>{
        const v=parseInt(pair,16)/255;
        return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      },0);
      return light>.179?"#000":"#fff";
    };
    for(const key of ["surface","tile","line"])modal.style.setProperty("--"+key,c[key]);
    modal.style.setProperty("--ink",inkFor(c.surface));
    modal.style.setProperty("--tile-ink",inkFor(c.tile));
    modal.style.setProperty("--stroke",c.stroke+"px");
    modal.style.setProperty("--drop",shadows[c.modalShadow]);
    const mono={mono:inkFor(c.tile),white:"#fff",black:"#000"}[c.iconMode];
    if(mono){
      grid.dataset.mono=mono==="#fff"?"white":"black";
      grid.style.setProperty("--mono",mono);
      if(mono!==inkFor(c.tile))grid.setAttribute("data-plate","");
    }
    if(c.iconMode==="gray")grid.setAttribute("data-gray","");
}

function followTheme(host,apply) {
    const system=matchMedia("(prefers-color-scheme: dark)");
    const nodes=[];
    // An explicit choice near the embed takes priority over the device preference.
    for(let node=host.parentElement;node;node=node.parentElement)nodes.push(node);
    function detect(){
      for(const node of nodes){
        for(const hint of [node.dataset.theme,node.dataset.bsTheme,node.dataset.colorScheme,...node.classList]){
          const mode=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(hint)?.[1];
          if(mode)return mode.toLowerCase();
        }
      }
      const scheme=getComputedStyle(nodes[0]).colorScheme.replace(/\bonly\b/g,"").trim();
      return scheme==="dark"||scheme==="light"?scheme:system.matches?"dark":"light";
    }
    let previous;
    const observer=new MutationObserver(update);
    function update(){
      if(!host.isConnected){
        observer.disconnect();
        system.removeEventListener("change",update);
        return;
      }
      const mode=detect();
      if(mode!==previous){previous=mode;apply(mode)}
    }
    for(const node of nodes)observer.observe(node,{childList:true,attributes:true,attributeFilter:["class","data-theme","data-bs-theme","data-color-scheme","style"]});
    system.addEventListener("change",update);
    update();
}

function mountShare(c, markup, words, preview) {
    "use strict";
    const script = document.currentScript;
    const doc = preview ? preview.doc : document;
    const host = doc.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    /*STYLE_START*/
    const cssEnd = markup.indexOf("</style>");
    let css = markup.slice(markup.indexOf("<style>")+7, cssEnd);
    root.innerHTML = markup.slice(cssEnd+8);
    /*STYLE_END*/
    if(doc.defaultView){
      if("adoptedStyleSheets" in root){
        const sheet = new doc.defaultView.CSSStyleSheet();
        sheet.replaceSync(css);
        root.adoptedStyleSheets = [sheet];
      }else{
        const style = doc.createElement("style");
        if(script?.nonce) style.nonce = script.nonce;
        style.textContent = css;
        root.prepend(style);
      }
    }
    const get = selector => root.querySelector(selector);
    const modal = get("#shareModal");
    const open = get("#openShare");
    const copy = get(".m-cp");
    const grid = get("[data-destinations]");
    const slack = get(".m-slack");
    const native = get(".m-native");
    host.lang = c.lang;
    /*CUSTOM_START*/
    const customLinks = new Map();
    const definitions = new Map(c.custom.map(item=>[item.id,item]));
    for(const link of grid.querySelectorAll("[data-service]")){
      const service = definitions.get(link.dataset.service);
      link.style.setProperty("--stripe",service.color);
      if(!preview?.serialize) link.firstElementChild.append(serviceLogo(doc,service));
      link.append(" "+service.name);
      customLinks.set(link,service);
    }
    /*CUSTOM_END*/
    /*LAYOUT_START*/
    // Positive limits count items per row. Negative limits count items per column.
    function arrange(limit,labels,iconSize) {
      if(labels==="auto")delete grid.dataset.labels;
      else grid.dataset.labels=labels;
      modal.toggleAttribute("data-scaled",iconSize!=="16");
      if(iconSize==="16")modal.style.removeProperty("--glyph-size");
      else modal.style.setProperty("--glyph-size",iconSize+"px");
      const items=Array.from(grid.querySelectorAll(".m-item"));
      const across=limit>0;
      const count=Math.max(1,across?Math.min(limit,items.length):Math.ceil(items.length/-limit));
      const focus=grid.contains(root.activeElement)?root.activeElement:null;
      if(across){
        if(grid.firstElementChild?.classList.contains("stack"))grid.replaceChildren(...items);
      }else{
        const stacks=doc.createDocumentFragment(),height=-limit;
        for(let i=0;i<items.length;i+=height){
          const column=doc.createElement("div");
          column.className="stack";
          column.append(...items.slice(i,i+height));
          stacks.append(column);
        }
        grid.replaceChildren(stacks);
        if(words.layouts && native?.hidden && native.parentElement.childElementCount===1)native.parentElement.hidden=true;
      }
      grid.dataset.limit=limit;
      modal.style.setProperty("--limit",(count===1?330:60+220*count)+"px");
      if(modal.open)fit();
      if(focus && root.activeElement!==focus)focus.focus();
    }
    /*LAYOUT_END*/
    /*STATIC_START*/
    const names = Array.from(grid.querySelectorAll("a.m-item"),el=>el.textContent.trim());
    const plus = words.suffix;
    const sub = c.subMode === "auto"
      ? names.slice(0,3).join(", ") + (names.length>3 ? plus : "")
      : c.subMode === "custom" ? c.sub : "";
    get(".main-txt").textContent = c.title;
    get(".sub-txt").textContent = sub;
    const heading=get(".modal-title");
    if(c.heading.trim())heading.textContent=c.heading;
    else{
      heading.remove();
      modal.removeAttribute("aria-labelledby");
      modal.setAttribute("aria-label",c.title);
    }
    get(".close-mod").setAttribute("aria-label",words.close);
    if(copy)copy.lastElementChild.textContent=c.copyText||words.copy;
    if(native) native.lastChild.textContent = " "+words.more;
    if(c.buttonTheme!=="both")paintButton(open,c);
    if(c.theme!=="both")paintDialog(modal,grid,c,c.theme);
    for(const item of grid.querySelectorAll(".m-item")){
      item.title=item===slack?words.slack:item.textContent.trim();
    }
    if(!words.layouts)arrange(c.layout==="horizontal"?c.perRow:-c.perColumn,c.labels,c.iconSize);
    if(preview?.serialize)return preview.serialize(c,words,root,css,open,modal,grid);
    /*STATIC_END*/
    if(preview) {
      doc.body.replaceChildren(host);
      modal.classList.add("demo");
      modal.addEventListener("click", event=>{
        const link=event.target.closest("a");
        if(link) {event.preventDefault();preview.inspect(link.href)}
      });
    } else if (script && doc.body.contains(script)) {
      script.before(host);
    } else {
      doc.body.append(host);
    }
    /*THEME_START*/
    if(c.buttonTheme==="both"||c.theme==="both"){
      followTheme(host,mode=>{
        if(c.buttonTheme==="both")paintButton(open,mode==="light"?c.buttonAlternate:c);
        if(c.theme==="both")paintDialog(modal,grid,mode==="light"?c.alternate:c,mode);
        if(modal.open)fit();
      });
    }
    /*THEME_END*/
    // Account for actual space, including scrollbars, and unavailable native sharing.
    function fit(){
      const width=grid.clientWidth;
      if(!width)return;
      const limit=+grid.dataset.limit,across=limit>0;
      const count=grid.childElementCount-Number(!!grid.lastElementChild?.hidden);
      const gap=parseFloat(doc.defaultView.getComputedStyle(grid).columnGap);
      const mode=grid.dataset.labels;
      const min=mode==="show"||(!across&&!mode)?165:44;
      const cols=Math.max(1,Math.min(count,across?limit:count,Math.floor((width+gap)/(min+gap))));
      grid.style.setProperty("--columns",cols);
      grid.toggleAttribute("data-tight",mode==="hide"||(!mode&&(width+gap)/cols-gap<145));
      grid.toggleAttribute("data-single",cols>1&&count%cols===1);
    }
    function show(on) {
      if(on) {
        /*LAYOUT_START*/
        if(words.layouts){
          const desktop=doc.defaultView.matchMedia("(min-width: 768px)");
          const apply=()=>arrange(...words.layouts[desktop.matches?0:1]);
          apply();
          desktop.addEventListener("change",apply);
          modal.addEventListener("close",()=>desktop.removeEventListener("change",apply),{once:true});
        }
        /*LAYOUT_END*/
        if(preview) modal.setAttribute('open','');
        else modal.showModal();
        fit();
        const observer=new ResizeObserver(fit);
        observer.observe(grid);
        modal.addEventListener("close",()=>observer.disconnect(),{once:true});
      } else modal.close();
      if(preview) {
        get("[data-launcher]").style.display=on?"none":"flex";
        preview.change(on);
      }
    }
    function pageData() {
      const url = shareAddress(preview ? "https://example.org/post" : window.location.href, words.filters);
      const title = preview ? "Sample post" : document.title;
      return { url, title, text: title ? title + " " + url : url };
    }

    function pinterestImage() {
      for (const selector of [
        'meta[property="og:image"]',
        'meta[name="twitter:image"]',
        'link[rel="image_src"]',
        'img[data-pin-media]:not([data-pin-nopin])',
        'article img:not([data-pin-nopin]), main img:not([data-pin-nopin])',
      ]) {
        const element = document.querySelector(selector);
        const value = element?.content || element?.href || element?.dataset.pinMedia ||
          element?.currentSrc || element?.getAttribute("src");
        if (!value?.trim()) continue;
        try {
          const image = new URL(value, document.baseURI);
          if (image.protocol === "https:" || image.protocol === "http:") return shareAddress(image.href,words.filters);
        } catch {
          // Try the next source if the image URL is invalid.
        }
      }
    }

    function updateLinks() {
      const { url, title, text } = pageData();
      for(const [link, service] of customLinks) {
        link.href = serviceURL(service.template, url, title);
      }
      const setLink = (selector, endpoint, params) => {
        if (!modal.querySelector(selector)) return;
        const target = new URL(endpoint);
        target.search = new URLSearchParams(params).toString();
        modal.querySelector(selector).href = target.href;
      };

      setLink(".m-wa", "https://api.whatsapp.com/send", { text });
      setLink(".m-rd", "https://www.reddit.com/submit", { url, title });
      setLink(".m-tg", "https://t.me/share/url", { url, text: title });
      setLink(".m-x", "https://twitter.com/intent/tweet", { url, text: title });

      // Facebook and LinkedIn read the preview title from the linked page.
      setLink(".m-fb", "https://www.facebook.com/sharer/sharer.php", { u: url });
      const pin = { url, description: title };
      const media = !preview && modal.querySelector(".m-pin") && pinterestImage();
      if (media) pin.media = media;
      setLink(".m-pin", "https://www.pinterest.com/pin/create/button/", pin);
      setLink(".m-li", "https://www.linkedin.com/sharing/share-offsite/", { url });
      setLink(".m-bs", "https://bsky.app/intent/compose", { text });
      if (modal.querySelector(".m-ma")) modal.querySelector(".m-ma").href =
        "https://share.joinmastodon.org/#text=" + encodeURIComponent(text);
      setLink(".m-th", "https://www.threads.com/intent/post", { text });
    }


    // Preserve ordinary links for keyboard, context menu and new-tab actions.
    open.onclick = () => {
      updateLinks();
      show(true);
      grid.scrollTop = 0;
      get(".modal-glass").scrollTop = 0;
    };
    updateLinks();
    for (const type of ["click", "pointerdown", "contextmenu", "auxclick"]) {
      grid.addEventListener(type, event => {
        if (event.target.closest("a.m-item")) updateLinks();
      }, true);
    }
    get(".close-mod").onclick = () => show(false);
    modal.addEventListener("click", event => {
      if (event.target === modal) show(false);
    });

    function copyAction(control, output, text, feedback) {
      const idle = output.textContent;
      let restore;
      control.onclick = async () => {
        const value = text(pageData());
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          window.prompt(control.title || idle, value);
          return;
        }
        output.textContent = feedback;
        control.setAttribute("data-copied","");
        clearTimeout(restore);
        restore = setTimeout(() => { output.textContent = idle; control.removeAttribute("data-copied"); }, 2000);
      };
    }
    if (copy) copyAction(copy, copy.lastElementChild, data => data.url, words.done);
    if (slack && !preview) copyAction(slack, slack.lastElementChild, data => data.text, words.copied);
    if (native && (preview || typeof navigator.share === "function")) {
      native.hidden = false;
      native.onclick = async () => {
        const {title, url, text} = pageData();
        if (preview) return preview.inspect(text);
        try {
          await navigator.share({title, text:title, url});
        } catch (reason) {
          if (reason?.name !== "AbortError") window.prompt(words.copy, url);
        }
      };
    }
    if(native?.hidden && native.parentElement!==grid && native.parentElement.childElementCount===1)
      native.parentElement.hidden=true;
    if(!grid.querySelector(".m-item:not([hidden])")) grid.hidden=true;
    if(preview && preview.open) show(true);
}

const maxLogoBytes=256*1024;
const maxConfigBytes=3*1024*1024;
const colorPattern=/^#[0-9a-f]{6}$/i;

const svgTags=new Set("svg g defs title desc path circle ellipse rect line polyline polygon linearGradient radialGradient stop clipPath mask".split(" "));
const svgProps=new Set(("id viewBox preserveAspectRatio width height x y x1 y1 x2 y2 cx cy r rx ry fx fy fr d points transform pathLength "+
  "opacity color fill fill-rule fill-opacity stroke stroke-width stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-dasharray stroke-dashoffset "+
  "clip-path clip-rule clipPathUnits mask maskUnits maskContentUnits vector-effect gradientUnits gradientTransform spreadMethod offset stop-color stop-opacity "+
  "version focusable role aria-hidden aria-label aria-labelledby").split(" "));
function svgSource(source) {
  if(typeof source!=="string"||!source.trim())throw Error("Paste an SVG logo or choose an SVG file.");
  if(new Blob([source]).size>maxLogoBytes)throw Error("The SVG must be 256 KB or smaller.");
  if(/<!DOCTYPE|<!ENTITY|<\?(?!xml\s)/i.test(source))throw Error("Use a standalone SVG without external resources.");
  const xml=new DOMParser().parseFromString(source.trim(),"image/svg+xml");
  const svg=xml.documentElement;
  const ns="http://www.w3.org/2000/svg";
  if(svg.tagName!=="svg"||xml.querySelector("parsererror")||(svg.namespaceURI&&svg.namespaceURI!==ns))
    throw Error("Enter complete, valid SVG code for the logo.");
  const elements=xml.getElementsByTagName("*");
  if(elements.length>4096)throw Error("Simplify the SVG to at most 4,096 elements.");
  const clean=document.implementation.createDocument(ns,"svg");
  const targets=new Map();
  for(const node of elements){
    if((node.namespaceURI&&node.namespaceURI!==ns)||!svgTags.has(node.tagName)||(node!==svg&&node.tagName==="svg"))
      throw Error("Unsupported SVG element. Use static shapes, paths and gradients.");
    const safe=node===svg?clean.documentElement:clean.createElementNS(ns,node.tagName);
    targets.set(node,safe);
    if(node!==svg)targets.get(node.parentNode).appendChild(safe);
    if(["title","desc"].includes(node.tagName))safe.textContent=node.textContent;
    for(const attr of [...node.attributes]){
      const key=attr.name, value=attr.value.trim();
      if(key==="xmlns"&&(value===ns||value===""))continue;
      if(node===svg&&key==="xmlns:xlink"&&value==="http://www.w3.org/1999/xlink")continue;
      if(attr.namespaceURI||!svgProps.has(key))throw Error("Unsupported SVG attribute. Use presentation attributes instead of CSS or scripts.");
      if(key==="id"&&!/^[a-zA-Z_][\w.:-]*$/.test(value))throw Error("Invalid SVG ID.");
      if(["fill","stroke","color","stop-color","clip-path","mask"].includes(key)){
        const local=/^url\(#[a-zA-Z_][\w.:-]*\)$/.test(value);
        const paint=/^(?:none|[a-z]+|#[\da-f]{3,8}|(?:rgb|hsl)a?\([\d.,%+\s/-]+\))$/i.test(value);
        if(!local&&!paint)throw Error("Use plain SVG colors or local references only.");
      }
      safe.setAttribute(key,value);
    }
  }
  const logo=clean.documentElement;
  // Normalize only the outer viewport. The artwork and internal coordinate system stay intact.
  let box=logo.getAttribute("viewBox");
  if(!box){
    const size=name=>/^([0-9.]+)(?:px)?$/i.exec(logo.getAttribute(name)||"")?.[1];
    const w=Number(size("width")), h=Number(size("height"));
    if(w>0 && h>0 && Number.isFinite(w+h))box="0 0 "+w+" "+h;
  }
  if(box){
    const values=box.trim().split(/[\s,]+/).map(Number);
    if(values.length!==4 || !values.every(Number.isFinite) || values[2]<=0 || values[3]<=0)
      throw Error("Use an SVG viewBox with a positive width and height.");
    logo.setAttribute("viewBox",values.join(" "));
    logo.setAttribute("width","24");
    logo.setAttribute("height","24");
  }
  logo.setAttribute("preserveAspectRatio","xMidYMid meet");
  if(!logo.hasAttribute("fill"))logo.setAttribute("fill","currentColor");
  const result=new XMLSerializer().serializeToString(logo);
  if(new Blob([result]).size>maxLogoBytes)throw Error("The complete SVG must be 256 KB or smaller.");
  return result;
}
function checkedTemplate(value) {
  if(typeof value!=="string"||value.length>4096)throw Error("The share URL must be 4,096 characters or fewer.");
  const text=value.trim();
  if(!/^https:\/\/[^\s\\/?#@{}]+(?:[/?#]|$)/i.test(text)||/[\x00-\x1f\\]/.test(text))
    throw Error("Enter a full HTTPS URL with a fixed hostname.");
  if(/[{}]/.test(text.replace(/\{(url|title)\}/g,"")))throw Error("Only {url} and {title} are valid placeholders.");
  if(!text.includes("{url}"))throw Error("Include {url} for the current page address.");
  try {
    const target=new URL(serviceURL(text,"https://example.org/post","Sample post"));
    if(!target.hostname||target.username||target.password)throw Error();
  } catch {throw Error("Check the URL of the sharing service.");}
  return text;
}
function checkedService(s) {
  if(!s||typeof s.id!=="string"||!/^custom[1-9]\d{0,8}$/.test(s.id))throw Error("Invalid service ID.");
  if(typeof s.name!=="string"||!s.name.trim()||s.name.length>48)throw Error("Enter a name of up to 48 characters.");
  if(typeof s.color!=="string"||!colorPattern.test(s.color))throw Error("Enter a hex color such as #123456.");
  return {id:s.id,name:s.name.trim(),color:s.color,template:checkedTemplate(s.template),svg:svgSource(s.svg)};
}

let editing=null, uploadVersion=0;
function editorError(message=""){
  $("formError").textContent=message;
  $("formError").hidden=!message;
  if(message)$("formError").scrollIntoView({block:"nearest"});
}
function draft(){
  const color=$("serviceHex").value.trim();
  return {name:$("serviceName").value,color:color.startsWith("#")?color:"#"+color,svg:$("svgCode").value,template:$("shareTemplate").value};
}
function sample(){
  editorError();
  const data=draft();
  $("serviceSample").classList.toggle("light",state.theme==="light");
  $("sampleName").textContent=data.name.trim()||"My service";
  if(!colorPattern.test(data.color))data.color=$("serviceColor").value;
  $("serviceSample").style.borderColor=data.color;
  try{
    data.svg=svgSource(data.svg);
    $("sampleIcon").replaceChildren(serviceLogo(document,data));
  }catch{$("sampleIcon").replaceChildren()}
  try{
    const template=checkedTemplate(data.template);
    $("sampleURL").textContent=new URL(serviceURL(template,"https://example.org/post","Sample post")).href;
  }catch(error){
    $("sampleURL").textContent=data.template.trim()?error.message:"A sample link will appear here.";
  }
}
function editService(item){
  editing=item||null;
  $("serviceForm").reset();
  $("editorTitle").textContent=editing?"Edit service":"Add a custom service";
  $("saveService").textContent=editing?"Save":"Add";
  $("removeService").hidden=!editing;
  $("serviceName").value=item?.name||"";
  $("serviceHex").value=$("serviceColor").value=item?.color||"#355bff";
  $("svgCode").value=item?.svg||"";
  $("shareTemplate").value=item?.template||"";
  sample();
  $("serviceEditor").showModal();
  $("serviceEditor").scrollTop=0;
  $("serviceName").focus();
}
function finishEdit(id){
  $("serviceEditor").close();
  opened=true;
  list();
  refresh();
  if(!id){$("addService").focus();return}
  const row=document.querySelector('[data-key="'+id+'"]');
  row.querySelector(".editService").focus({preventScroll:true});
  row.scrollIntoView({block:"nearest"});
  const host=$("frame").contentDocument.body.firstElementChild;
  const link=host?.shadowRoot?.querySelector('[data-service="'+id+'"]');
  if(link)link.parentElement.scrollTop=link.offsetTop-link.parentElement.offsetTop;
}
function initServiceEditor(){
  $("addService").onclick=()=>editService();
  $("cancelEdit").onclick=$("cancelX").onclick=()=>$("serviceEditor").close();
  $("serviceEditor").onclose=()=>{uploadVersion++;$("saveService").disabled=false};
  $("serviceForm").oninput=e=>{
    if(e.target===$("logoFile"))return;
    if(e.target===$("svgCode")){uploadVersion++;$("saveService").disabled=false}
    if(e.target===$("serviceColor"))$("serviceHex").value=e.target.value;
    if(e.target===$("serviceHex")&&colorPattern.test(draft().color))$("serviceColor").value=draft().color;
    sample();
  };
  document.querySelectorAll("[data-token]").forEach(b=>b.onclick=()=>{
    const el=$("shareTemplate");
    el.setRangeText(b.dataset.token,el.selectionStart,el.selectionEnd,"end");
    el.focus();sample();
  });
  $("uploadSvg").onclick=()=>$("logoFile").click();
  $("logoFile").onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    const version=++uploadVersion;
    e.target.value="";
    $("saveService").disabled=true;
    try{
      if(file.size>maxLogoBytes)throw Error("The SVG must be 256 KB or smaller.");
      const text=await file.text();
      if(version!==uploadVersion)return;
      $("svgCode").value=text;
      sample();svgSource(text);
    }catch(error){if(version===uploadVersion)editorError(error.message)}
    finally{if(version===uploadVersion)$("saveService").disabled=false}
  };
  $("serviceForm").onsubmit=e=>{
    e.preventDefault();
    let index=1;
    while(state.order.includes("custom"+index))index++;
    const id=editing?.id||"custom"+index;
    try{
      const data=checkedService({...draft(),id});
      const custom=editing?state.custom.map(s=>s.id===id?data:s):[...state.custom,data];
      if(new Blob([JSON.stringify(custom)]).size>maxConfigBytes)throw Error("Your custom services exceed 3 MB in total. Reduce the size of your SVG files.");
      state.custom=custom;
      if(!editing){state.order.push(id);state.selected.push(id)}
    }catch(error){editorError(error.message);return}
    finishEdit(id);
  };
  $("removeService").onclick=()=>{
    if(!editing)return;
    const {id,name}=editing;
    if(!state.copy&&state.selected.length===1&&state.selected.includes(id)){
      editorError("First enable another service or turn on “Copy link”.");return;
    }
    if(!confirm("Remove “"+name+"” from this configuration?"))return;
    state.custom=state.custom.filter(s=>s.id!==id);
    state.order=state.order.filter(k=>k!==id);
    state.selected=state.selected.filter(k=>k!==id);
    finishEdit();
  };
}

// Raster uploads are decoded locally and stored as a small, static PNG.
// SVG artwork follows the same validation rules as custom services.
function checkedButtonImage(source){
  if(!source)return "";
  if(source.length<=360000 && /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(source)){
    const header=atob(source.slice(22,54));
    const data=new DataView(Uint8Array.from(header,c=>c.charCodeAt(0)).buffer);
    if(header.slice(12,16)==="IHDR" && [16,20].every(i=>data.getUint32(i)>0&&data.getUint32(i)<=192))return source;
    throw Error("Invalid button image.");
  }
  return svgSource(source);
}
async function readButtonImage(file){
  if(/\.svg$/i.test(file.name)||file.type==="image/svg+xml"){
    if(file.size>maxLogoBytes)throw Error("Choose an SVG up to 256 KB.");
    return svgSource(await file.text());
  }
  if(file.size>4*1024*1024)throw Error("Choose an image up to 4 MB.");
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const head=String.fromCharCode(...bytes);
  if(!head.startsWith("\x89PNG\r\n\x1a\n")&&!head.startsWith("\xff\xd8\xff")&&
     !(head.startsWith("RIFF")&&head.endsWith("WEBP")))throw Error("Choose a static SVG, PNG, JPG or WebP image.");
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();
    img.src=url;
    await img.decode();
    const canvas=document.createElement("canvas");
    const scale=Math.min(1,192/Math.max(img.naturalWidth,img.naturalHeight));
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
    return checkedButtonImage(canvas.toDataURL("image/png"));
  }catch{throw Error("Could not read the image. Try another PNG, JPG or WebP file.")}
  finally{URL.revokeObjectURL(url)}
}

const libraryKey="shareStudio.templates.v1";
let templates=[], activeId=null, librarySource=null, libraryProblem="", naming=null;
const activeTemplate=()=>templates.find(t=>t.id===activeId&&!t.original);
const templateKey=name=>name.normalize("NFC").toLocaleLowerCase("en");
function templateName(value){
  if(typeof value!=="string"||!value.trim()||value.trim().length>80||/[\u0000-\u001f]/.test(value))
    throw Error("Enter a template name between 1 and 80 characters.");
  return value.trim();
}
// Keep the draft independent of saved templates.
function signature(config){
  return JSON.stringify([...keys.map(key=>config[key]),config.alternate,config.buttonAlternate,config.order,config.selected,config.custom]);
}
function changedDraft(){
  return signature(state)!==signature(activeTemplate()?.config||defaults);
}
function mayReplaceDraft(){
  return !changedDraft()||confirm("Loading this will discard your latest changes to the draft. Continue?");
}
function updateLibraryStatus(){
  const item=activeTemplate();
  const status=$("templateStatus");
  status.hidden=!item;
  status.textContent=item?.name||"";
  const dirty=changedDraft();
  const modified=!!item&&dirty;
  const draft=$("draftStatus");
  const autosave=$("autosave").checked;
  const label=autosave?"Draft autosaved":dirty?"Unsaved draft":item?"Template saved":"Autosave off";
  if(draft.textContent!==label)draft.textContent=label;
  draft.classList.toggle("unsaved",dirty&&!autosave);
  status.classList.toggle("modified",modified);
  $("openLibrary").title=item?item.name+(modified?" · Template has changes to update":""):"Manage templates. Enable draft autosave in Privacy.";
}
function readLibrary(){
  try{
    const raw=localStorage.getItem(libraryKey);
    const entries=raw===null?[]:JSON.parse(raw);
    const seenIds=new Set(),seenNames=new Set();
    if(!Array.isArray(entries))throw Error();
    const parsed=entries.map(({id,name,config})=>{
      name=templateName(name);
      const key=templateKey(name);
      if(!Number.isSafeInteger(id)||id<1||seenIds.has(id)||seenNames.has(key))throw Error();
      seenIds.add(id);seenNames.add(key);
      return {id,name,...localConfig(config)};
    });
    templates=parsed;
    librarySource=raw;
    libraryProblem="";
    if(!activeTemplate())activeId=null;
  }catch{
    libraryProblem="Unable to read local templates. Check whether your browser allows local storage. You can still download shareprism.js.";
  }
}
function commitLibrary(next){
  if(libraryProblem)throw Error(libraryProblem);
  const raw=JSON.stringify(next.map(({id,name,config,original})=>({id,name,config:original||config})));
  let stale=false;
  try{
    stale=localStorage.getItem(libraryKey)!==librarySource;
    if(!stale)localStorage.setItem(libraryKey,raw);
  }catch{
    throw Error("Unable to save. Check that local storage is available and has enough free space.");
  }
  if(stale)throw Error("Templates changed in another tab. Close and reopen the template list.");
  templates=next;
  librarySource=raw;
}
function notice(text="",problem=false){
  const box=$("libNotice");
  box.hidden=!text;
  box.classList.toggle("problem",problem);
  box.textContent=text;
  if(text)box.scrollIntoView({block:"nearest"});
}
function freeName(base,used,copy=false){
  let candidate=base;
  for(let n=1;copy||used.has(templateKey(candidate));n++){
    const suffix=copy?(n===1?" – Copy":" – Copy "+n):" ("+(n+1)+")";
    candidate=base.slice(0,80-suffix.length).trimEnd()+suffix;
    if(!used.has(templateKey(candidate)))break;
  }
  return candidate;
}
function nameMode(action,source){
  naming=source?{action,source}:null;
  const name=$("templateName");
  name.value=action==="duplicate"?freeName(source.name,new Set(templates.map(t=>templateKey(t.name))),true):source?.name||"";
  $("templateLabel").textContent=action==="duplicate"?"Save and open a copy of “"+source.name+"”":action==="rename"?"Rename template":"Save current settings as a template";
  $("saveTemplate").textContent=action==="duplicate"?"Duplicate":action==="rename"?"Rename":"Save";
  $("cancelNaming").hidden=!naming;
  $("activeCard").hidden=!activeTemplate()||!!naming;
  notice();
  if(naming){name.focus();name.select()}
}
function useConfig(config,id=null){
  state=structuredClone(config);
  activeId=id;
  sync();list();tab("services");refresh();
}
function handleTemplate(action,item){
  if(action==="load"){
    if(item.original&&!confirm("Open a copy without custom services that have unsupported SVGs or URLs? The original template stays in your library."))return;
    if(!mayReplaceDraft())return;
    $("library").close();
    useConfig(item.config,item.original?null:item.id);
    notify("Loaded “"+item.name+"”.");
  }else if(action==="delete"){
    if(!confirm("Delete the template “"+item.name+"”? Your current settings will stay in the editor."))return;
    commitLibrary(templates.filter(t=>t.id!==item.id));
    if(item.id===activeId){activeId=null;refresh()}
    showTemplates();
    notice("Template deleted.");
  }else nameMode(action,item);
}
function showTemplates(){
  nameMode();
  updateLibraryStatus();
  const item=activeTemplate();
  if(item){
    $("activeName").textContent=item.name;
    const modified=changedDraft();
    $("updateTemplate").disabled=!modified;
    $("updateTemplate").innerHTML=modified?icons.save+"Update":icons.check+"Saved";
  }
  $("backup").disabled=templates.length===0;
  $("libCount").textContent=templates.length;
  const rows=templates.map(t=>{
    const row=document.createElement("div");
    row.className="templateRow";
    row.dataset.current=String(t.id===activeId);
    const swatch=document.createElement("span");
    swatch.className="swatch";
    swatch.setAttribute("aria-hidden","true");
    swatch.style.borderColor=t.config.accent;
    swatch.style.backgroundColor=t.config.fill;
    swatch.style.color=t.config.ink;
    if(t.config.icon==="custom"&&t.config.buttonImage)swatch.append(launcherImage(document,t.config));
    else swatch.textContent=t.config.icon||"A";
    const text=document.createElement("div");
    text.className="summary";
    const name=document.createElement("strong"), meta=document.createElement("small");
    name.textContent=t.name;
    const count=t.config.selected.length;
    meta.textContent=count+(count===1?" service":" services")+" · "+{de:"German",pt:"Portuguese",en:"English"}[t.config.lang];
    if(t.original)meta.textContent="Needs review · Load a copy without incompatible services";
    text.append(name,meta);
    const actions=document.createElement("div");
    actions.className="templateBtns";
    for(const [action,label,icon] of [["load","Load"],["duplicate","Duplicate","copy"],["rename","Rename","pencil"],["delete","Delete","trash-2"]]){
      const btn=document.createElement("button");
      if(t.original&&action==="duplicate")continue;
      btn.dataset.action=action;
      btn.title=label+" – "+t.name;
      btn.setAttribute("aria-label",btn.title);
      if(icon){btn.className="libIcon";btn.innerHTML=icons[icon]}
      else btn.textContent=label;
      btn.onclick=()=>{
        try{handleTemplate(action,t)}catch(error){notice(error.message,true)}
      };
      actions.append(btn);
    }
    row.append(swatch,text,actions);
    return row;
  });
  $("templateList").replaceChildren(...rows);
  if(libraryProblem)notice(libraryProblem,true);
}
function nextTemplateId(){
  return templates.reduce((next,t)=>Math.max(next,t.id+1),Date.now());
}
function initLibrary(){
  readLibrary();
  $("openLibrary").onclick=()=>{
    readLibrary();showTemplates();
    $("library").showModal();$("library").scrollTop=0;
  };
  $("closeLibrary").onclick=()=>$("library").close();
  $("cancelNaming").onclick=()=>{nameMode();$("templateName").focus()};
  $("templateForm").onsubmit=e=>{
    e.preventDefault();
    try{
      const name=templateName($("templateName").value);
      const rename=naming?.action==="rename";
      const source=naming?.source;
      if(templates.some(t=>(!rename||t.id!==source.id)&&templateKey(t.name)===templateKey(name)))
        throw Error("That name is already in use. Choose a different name.");
      if(rename){
        commitLibrary(templates.map(t=>t.id===source.id?{...t,name}:t));
        showTemplates();notice("Template renamed.");
        return;
      }
      if(source&&!mayReplaceDraft())return;
      const config=structuredClone(validated(source?.config||state));
      const entry={id:nextTemplateId(),name,config};
      commitLibrary([entry,...templates]);
      $("library").close();
      if(source)useConfig(config,entry.id);
      else{activeId=entry.id;refresh()}
      notify("Saved “"+name+"”.");
    }catch(error){notice(error.message,true)}
  };
  $("updateTemplate").onclick=()=>{
    const active=activeTemplate();
    if(!active||!confirm("Replace the saved settings for “"+active.name+"” with your current draft?"))return;
    try{
      const config=structuredClone(validated(state));
      commitLibrary(templates.map(t=>t.id===active.id?{...t,config}:t));
      showTemplates();notice("Template updated.");
    }catch(error){notice(error.message,true)}
  };
  $("backup").onclick=()=>{
    const data={format:"shareprism-templates-1",templates:templates.map(({name,config,original})=>({name,config:original||config}))};
    const link=document.createElement("a");
    link.download="SharePrism-Studio-Templates.json";
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  $("restore").onclick=()=>$("backupFile").click();
  $("backupFile").onchange=async e=>{
    const file=e.target.files[0];
    e.target.value="";
    if(!file)return;
    const opening=librarySource;
    $("restore").disabled=true;
    try{
      let imported;
      try{
        if(file.size>32*1024*1024)throw Error();
        const data=JSON.parse(await file.text());
        if(!["shareprism-templates-1","share-studio-templates-1"].includes(data.format)||!Array.isArray(data.templates)||!data.templates.length)throw Error();
        imported=data.templates.map(t=>{
          try{return {name:templateName(t.name),config:validated(t.config)}}catch(error){
            // Offer a safe copy when restoring backups with older logos or HTTP destinations.
            if(!Array.isArray(t.config?.custom))throw error;
            for(const item of t.config.custom)checkedTemplate(item.template.replace(/^http:/i,"https:"));
            return {name:templateName(t.name),...localConfig(t.config)};
          }
        });
      }catch{throw Error("This file is not a valid SharePrism Studio template backup.")}
      if(!$("library").open)return;
      if(imported.some(t=>t.original)){
        if(!confirm("This backup contains incompatible services. Restore copies without those services? Your backup file stays unchanged."))return;
        imported=imported.map(({name,config})=>({name,config}));
      }
      if(librarySource!==opening)throw Error("The list changed. Select the backup again.");
      const used=new Set(templates.map(t=>templateKey(t.name)));
      let nextId=nextTemplateId(),collisions=0;
      for(const entry of imported){
        const name=freeName(entry.name,used);
        if(name!==entry.name)collisions++;
        entry.name=name;entry.id=nextId++;used.add(templateKey(name));
      }
      commitLibrary([...imported,...templates]);
      showTemplates();
      notice(imported.length+(imported.length===1?" template added.":" templates added.")+(collisions?" A number was added to duplicate names.":""));
    }catch(error){notice(error.message,true)}
    finally{$("restore").disabled=false}
  };
}

// The select remains the single source for option values and import validation.
function initDropdowns(){
  let current=null;
  const pickers=[];
  for(const field of document.querySelectorAll(".fields select")){
    const label=field.parentElement;
    const caption=document.createElement("span");
    caption.id=field.id+"Caption";
    caption.textContent=label.firstChild.textContent;
    label.firstChild.replaceWith(caption);
    const button=document.createElement("button");
    button.type="button";
    button.id=field.id+"Picker";
    button.className="picker";
    label.htmlFor=button.id;
    field.hidden=true;
    field.before(button);
    label.after(field);
    const value=document.createElement("span");
    button.append(value);
    button.insertAdjacentHTML("beforeend",icons["chevron-down"]);
    const menu=document.createElement("div");
    menu.id=field.id+"Menu";
    menu.className="choiceMenu";
    menu.hidden=true;
    menu.setAttribute("role","listbox");
    menu.setAttribute("aria-labelledby",caption.id);
    button.setAttribute("role","combobox");
    button.setAttribute("aria-labelledby",caption.id);
    button.setAttribute("aria-controls",menu.id);
    button.setAttribute("aria-expanded","false");
    document.body.append(menu);
    let active=0, prefix="",lastTyped=0;
    const options=Array.from(field.options,(item,i)=>{
      const row=document.createElement("div");
      row.id=menu.id+i;
      row.dataset.value=item.value;
      row.setAttribute("role","option");
      row.textContent=item.textContent;
      row.insertAdjacentHTML("beforeend",icons.check);
      row.onpointermove=e=>{if(e.pointerType==="mouse")highlight(i)};
      row.onclick=()=>choose(i);
      menu.append(row);
      return row;
    });
    function sync(){
      value.textContent=field.selectedOptions[0].textContent;
      options.forEach((row,i)=>row.setAttribute("aria-selected",i===field.selectedIndex));
    }
    function position(){
      const rect=button.getBoundingClientRect();
      const view=window.visualViewport;
      const x=view?.offsetLeft||0,y=view?.offsetTop||0;
      const w=view?.width||document.documentElement.clientWidth;
      const h=view?.height||window.innerHeight;
      if(!rect.width||rect.bottom<=y||rect.top>=y+h)return close();
      const width=Math.min(w-16,Math.max(rect.width,164));
      menu.style.width=width+"px";
      menu.style.left=Math.max(x+8,Math.min(rect.left,x+w-width-8))+"px";
      const above=rect.top-y-14,below=y+h-rect.bottom-14;
      const up=below<menu.scrollHeight+2 && above>below;
      menu.style.maxHeight=Math.max(0,up?above:below)+"px";
      menu.style.top=(up?rect.top-6-menu.offsetHeight:rect.bottom+6)+"px";
    }
    function highlight(i){
      active=i;
      const row=options[i];
      for(const option of options)option.classList.toggle("highlight",row===option);
      button.setAttribute("aria-activedescendant",row.id);
      if(row.offsetTop<menu.scrollTop)menu.scrollTop=row.offsetTop;
      if(row.offsetTop+row.offsetHeight>menu.scrollTop+menu.clientHeight)
        menu.scrollTop=row.offsetTop+row.offsetHeight-menu.clientHeight;
    }
    function open(){
      current?.close();
      button.focus({preventScroll:true});
      current={button,menu,close,position};
      menu.hidden=false;
      button.setAttribute("aria-expanded","true");
      position();
      highlight(field.selectedIndex);
    }
    function close(){
      if(current?.button!==button)return;
      current=null;
      menu.hidden=true;
      button.setAttribute("aria-expanded","false");
      button.removeAttribute("aria-activedescendant");
      prefix="";
    }
    function choose(i){
      close();
      button.focus({preventScroll:true});
      if(field.selectedIndex===i)return;
      field.selectedIndex=i;
      for(const event of ["input","change"])field.dispatchEvent(new Event(event,{bubbles:true}));
    }
    button.onclick=()=>menu.hidden?open():close();
    menu.onmousedown=e=>e.preventDefault();
    button.onkeydown=e=>{
      if(e.ctrlKey||e.metaKey)return;
      const key=e.key;
      if(key==="Tab"){if(!menu.hidden)choose(active);return}
      if(key==="Escape"){if(!menu.hidden){e.preventDefault();close()}return}
      if(key==="Enter"||key===" "){
        e.preventDefault();
        if(menu.hidden)open();else choose(active);
      }else if(["ArrowDown","ArrowUp","Home","End"].includes(key)){
        e.preventDefault();
        if(menu.hidden)open();
        const last=options.length-1;
        highlight(key==="Home"?0:key==="End"?last:Math.max(0,Math.min(last,active+(key==="ArrowDown"?1:-1))));
      }else if(key.length===1&&!e.altKey){
        e.preventDefault();
        if(menu.hidden)open();
        prefix=(e.timeStamp-lastTyped<600?prefix:"")+key.toLowerCase();
        lastTyped=e.timeStamp;
        const i=options.findIndex(row=>row.textContent.toLowerCase().startsWith(prefix));
        if(i!==-1)highlight(i);
      }
    };
    pickers.push(sync);
  }
  function outside(e){
    if(current&&!current.menu.contains(e.target)&&!current.button.contains(e.target))current.close();
  }
  document.addEventListener("pointerdown",outside,true);
  document.addEventListener("focusin",outside);
  window.addEventListener("blur",()=>current?.close());
  const position=()=>current?.position();
  window.addEventListener("resize",position);
  document.addEventListener("scroll",e=>{if(e.target!==current?.menu)position()},true);
  window.visualViewport?.addEventListener("resize",position);
  window.visualViewport?.addEventListener("scroll",position);
  return ()=>pickers.forEach(sync=>sync());
}

"use strict";
const $=id=>document.getElementById(id);
const ids=Object.keys(assets.cards).filter(id=>id!=="native"&&id!=="copy");
// Older files without privacy settings shared the original URL.
const legacyPrivacy={stripTracking:false,stripSensitive:false,stripHash:false,stripQuery:false};
function filters(c){
  return Number(c.stripTracking)+2*Number(c.stripSensitive)+4*Number(c.stripHash)+8*Number(c.stripQuery);
}
const palettes={
  dark:{surface:"#121214",tile:"#1e1e21",line:"#363639"},
  light:{surface:"#ffffff",tile:"#e6eaf1",line:"#cbd2df"}
};
const designDefaults={buttonShadow:"none",hover:"none",buttonImage:"",stroke:"1",modalShadow:"medium",iconMode:"brand",labels:"auto"};
const appearanceKeys=["surface","tile","line","stroke","modalShadow","iconMode"];
function preset(mode){
  return {...palettes[mode],stroke:"1",modalShadow:"medium",iconMode:"brand"};
}
const buttonColors={
  dark:{fill:"#0a0a0a",ink:"#ffffff",accent:"#ff0055",second:"#7000ff",outline:"#ff0055"},
  light:{fill:"#ffffff",ink:"#19191c",accent:"#c00048",second:"#7000ff",outline:"#c00048"}
};
function buttonPreset(mode){
  return {...buttonColors[mode],icon:"⚡",buttonImage:"",style:"neon",size:"normal",width:360,radius:15,
    align:"center",animate:true,buttonShadow:"none",hover:"none"};
}
const buttonKeys=Object.keys(buttonPreset("dark"));
const defaults={
  ...designDefaults,...palettes.dark,alternate:preset("light"),
  ...buttonPreset("dark"),buttonAlternate:buttonPreset("light"),buttonTheme:"both",
  ...legacyPrivacy,stripTracking:true,
  languageVersion:3,minify:false,obfuscate:false,
  lang:"en",title:"SHARE NOW",heading:"SHARE VIA",copyText:"Direct link",
  subMode:"auto",sub:"",
  theme:"both",layout:"horizontal",perRow:2,perColumn:6,
  mobileLayout:"horizontal",mobilePerRow:2,mobilePerColumn:6,iconSize:"16",mobileIconSize:"16",mobileLabels:"auto",copy:true,native:true,order:[...ids],selected:[...ids],custom:[]
};
const widgetLabels = {
      de: {close:"Schließen",copy:"Link kopieren",done:"✅ KOPIERT!",more:"Weitere Optionen",slack:"Titel und Link kopieren und Slack öffnen",copied:"Kopiert!",suffix:" und mehr"},
      en: {close:"Close",copy:"Direct link",done:"✅ COPIED!",more:"More options",slack:"Copy title and link, then open Slack",copied:"Copied!",suffix:" and more"},
      pt: {close:"Fechar",copy:"Copiar Link Direto",done:"✅ COPIADO!",more:"Mais opções",slack:"Copiar título e link e abrir o Slack",copied:"Copiado!",suffix:" e +"}
    };
const language={
  pt:{title:"COMPARTILHAR AGORA",heading:"ENVIAR PARA:",copyText:"Copiar Link Direto"},
  de:{title:"JETZT TEILEN",heading:"TEILEN ÜBER",copyText:"Link kopieren"},
  en:{title:"SHARE NOW",heading:"SHARE VIA",copyText:"Direct link"}
};
const keys=Object.keys(defaults).filter(k=>k!=="languageVersion"&&k!=="alternate"&&k!=="buttonAlternate"&&!Array.isArray(defaults[k]));
const mobileKeys={layout:"mobileLayout",perRow:"mobilePerRow",perColumn:"mobilePerColumn",iconSize:"mobileIconSize",labels:"mobileLabels"};
const desktopKeys=Object.fromEntries(Object.entries(mobileKeys).map(([field,mobile])=>[mobile,field]));
const controls=keys.filter(k=>!desktopKeys[k]);
let editingMobile=false,editingLight=false;
const buttonMode=()=>state.buttonTheme==="both"?(editingLight?"light":"dark"):state.buttonTheme;
const buttonLook=()=>state.buttonTheme==="both"&&editingLight?state.buttonAlternate:state;
const activeMode=()=>state.theme==="both"?(editingLight?"light":"dark"):state.theme;
const activeLook=()=>state.theme==="both"&&editingLight?state.alternate:state;
const setting=k=>editingMobile && mobileKeys[k] ? mobileKeys[k] : k;
// Preserve existing drafts and named templates on the same origin.
const appearanceKey="shareStudio.appearance.v1";
const storeKey="shareStudio.v1", marker="const sharePrismV1 = ";
let state=structuredClone(defaults),opened=true,dragged="",timer,frameReady=false;
function notify(msg){
  $("toast").textContent=msg;
  $("toast").hidden=false;
  clearTimeout(timer);
  timer=setTimeout(()=>$("toast").hidden=true,3200);
}
function validated(value){
  const next={};
  if(!value||typeof value!=="object")throw Error();
  // Older exports combined minification and obfuscation in one switch.
  // Older layouts used Automatic (two across) or Single column.
  if(value.layout==="auto"||value.layout==="single")
    value={...value,perRow:value.layout==="single"?1:2,layout:"horizontal"};
  // Files predating button themes contain one fixed appearance.
  value={...designDefaults,buttonTheme:"dark",outline:value.accent,...palettes[value.theme==="both"?"dark":value.theme],...legacyPrivacy,perRow:defaults.perRow,perColumn:defaults.perColumn,iconSize:defaults.iconSize,minify:value.obfuscate===true,obfuscate:false,...value};
  // Older drafts, templates and scripts shared some or all display settings.
  for(const [desktop,mobile] of Object.entries(mobileKeys)){
    if(!Object.hasOwn(value,mobile))value[mobile]=value[desktop];
  }
  function check(k,v){
    const el=$(desktopKeys[k]||k);
    if(typeof v!==typeof defaults[k])throw Error();
    if(el.tagName==="SELECT" && !Array.from(el.options).some(o=>o.value===v))throw Error();
    if(el.type==="number" && (!Number.isSafeInteger(v)||v<1))throw Error();
    if(el.type==="range" && (!Number.isInteger(v)||v<+el.min||v>+el.max||(v-el.min)%+el.step))throw Error();
    if(el.type==="color"&&!/^#[a-f0-9]{6}$/i.test(v))throw Error();
    if((el.type==="text"||el.type==="textarea") && (v.length>el.maxLength||(el.required&&!v.trim())))throw Error();
    return v;
  }
  for(const k of keys)next[k]=check(k,value[k]);
  function alternate(raw,fields,fallback){
    if(raw===undefined)return fallback;
    if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error();
    return Object.fromEntries(fields.map(key=>[key,check(key,raw[key])]));
  }
  next.alternate=alternate(value.alternate,appearanceKeys,preset(next.theme==="light"?"dark":"light"));
  next.buttonAlternate=alternate(value.buttonAlternate,buttonKeys,buttonPreset(next.buttonTheme==="light"?"dark":"light"));
  for(const look of [next,next.buttonAlternate]){
    look.buttonImage=checkedButtonImage(look.buttonImage);
    if(look.icon==="custom"&&!look.buttonImage)throw Error("Choose a button image.");
  }
  // Upgrade old defaults while preserving custom labels and later language choices.
  if(![2,3].includes(value.languageVersion)){
    for(const field of ["title","heading","copyText"]){
      if(next[field]===language[next.lang][field]||(field==="copyText"&&next.lang==="en"&&next.copyText==="Copy link"))next[field]=language.en[field];
    }
    next.lang="en";
  }
  if(value.languageVersion!==3 && next.lang==="en" && next.copyText==="Copy direct link"){
    next.copyText=language.en.copyText;
  }
  next.languageVersion=defaults.languageVersion;
  const custom=value.custom===undefined?[]:value.custom;
  if(!Array.isArray(custom)||new Blob([JSON.stringify(custom)]).size>maxConfigBytes)throw Error();
  next.custom=custom.map(checkedService);
  const known=new Set([...ids,...next.custom.map(item=>item.id)]);
  if(known.size!==ids.length+custom.length)throw Error();
  for(const k of ["order","selected"]){
    const list=value[k];
    if(!Array.isArray(list)||list.length>known.size||new Set(list).size!==list.length||!list.every(id=>known.has(id)))throw Error();
    next[k]=list;
  }
  if(next.order.length!==known.size||(!next.copy&&!next.selected.length))throw Error();
  return next;
}
// A legacy local entry may reference a logo or address that is no longer
// permitted. Keep its original data in storage until the user chooses to edit it.
function localConfig(value){
  try{return {config:validated(value)}}catch(error){
    if(!Array.isArray(value?.custom)||!value.custom.length)throw error;
    const rejected=new Set();
    const custom=value.custom.filter(item=>{
      try{checkedService(item);return true}catch{
        if(!/^custom[1-9]\d{0,8}$/.test(item?.id))throw error;
        rejected.add(item.id);return false;
      }
    });
    if(!rejected.size)throw error;
    const keep=id=>!rejected.has(id);
    const order=value.order.filter(keep),selected=value.selected.filter(keep);
    return {config:validated({...value,custom,order,selected,copy:value.copy||!selected.length}),original:value};
  }
}
try{
  const saved=localStorage.getItem(storeKey);
  if(saved){
    const draft=JSON.parse(saved),entry=localConfig(draft);
    state=entry.config;
    if(entry.original){
      notify("Draft opened without incompatible services. The original is saved. Autosave is off.");
    }else{
      activeId=draft.templateId??null;
      $("autosave").checked=true;
    }
  }
}catch{notify("Saved draft unavailable. Autosave is off. Check browser storage, HTTPS URLs and SVG logos.")}
$("autosave").onchange=()=>{
  if($("autosave").checked){saveDraft();return}
  updateLibraryStatus();
  try{localStorage.removeItem(storeKey)}
  catch{notify("Could not remove the saved draft. Check browser storage.")}
};
$("clearStudio").onclick=()=>{
  if(!confirm("Delete all SharePrism Studio templates and drafts in this browser, reset the editor and turn off autosave? This cannot be undone."))return;
  $("autosave").checked=false;
  updateLibraryStatus();
  try{
    localStorage.removeItem(storeKey);
    localStorage.removeItem(libraryKey);
    localStorage.removeItem(appearanceKey);
    setAppearance(null);
  }catch{notify("Could not clear all Studio data. Check browser storage.");return}
  templates=[];librarySource=null;libraryProblem="";naming=null;
  editing=null;uploadVersion++;
  $("serviceForm").reset();$("sampleIcon").replaceChildren();
  $("sampleName").textContent=$("sampleURL").textContent=$("url").textContent="";
  useConfig(defaults);
  showTemplates();$("activeName").textContent="";
  notify("Studio data cleared. Autosave is off.");
};
window.addEventListener("storage",e=>{
  if(e.key===appearanceKey||e.key===null)setAppearance(e.newValue);
  if(e.key===storeKey||e.key===null){
    const sameDraft=e.newValue===JSON.stringify({...state,templateId:activeId});
    if($("autosave").checked&&!sameDraft){
      $("autosave").checked=false;
      updateLibraryStatus();
      notify("Draft changed in another tab. Autosave is off.");
    }
  }
  if(e.key===libraryKey||e.key===null){
    readLibrary();updateLibraryStatus();
    if($("library").open)showTemplates();
  }
});
function markup(c){
  const items=c.order.filter(k=>c.selected.includes(k)).map(k=>assets.cards[k] ??
    '<a target="_blank" rel="nofollow noopener external noreferrer" class="m-item m-custom" data-service="'+k+'"><i class="glyph" aria-hidden="true"></i></a>');
  if(c.copy)items.push(assets.cards.copy);
  if(c.native)items.push(assets.cards.native);
  return assets.before+items.join("\n")+assets.after;
}
const packedMarker="/*S2*/";
function jsData(value){
  return JSON.stringify(value).replaceAll("<","\\u003c").replaceAll("\u2028","\\u2028").replaceAll("\u2029","\\u2029");
}
// Five JS-safe ASCII digits per four bytes, with a shortened final group.
function pack85(bytes){
  let text="";
  for(let i=0;i<bytes.length;i+=4){
    let value=(bytes[i]|bytes[i+1]<<8|bytes[i+2]<<16|bytes[i+3]<<24)>>>0;
    for(let k=Math.min(4,bytes.length-i)+1;k--;value=Math.floor(value/85)){
      let code=value%85+35;
      if(code>=60)code++;
      if(code>=92)code++;
      text+=String.fromCharCode(code);
    }
  }
  return text;
}
// Filter only leaf rules in the fixed widget stylesheet. Keep media and
// container conditions, responsive layout overrides and shared selectors.
function widgetCSS(c){
  const buttons=c.buttonTheme==="both"?[c,c.buttonAlternate]:[c];
  const dialogs=c.theme==="both"?[c,c.alternate]:[c];
  return assets.css.replace(/([^{}]+)\{[^{}]*\}/g,(rule,selector)=>{
    if(selector.includes(".demo"))return "";
    if(selector.includes("[data-hover")&&buttons.every(b=>b.hover==="none"))return "";
    if(selector.includes("[data-tight]")&&c.labels==="show"&&c.mobileLabels==="show")return "";
    if(selector.includes(".m-cp")&&!c.copy)return "";
    if(!c.selected.includes("x")&&!c.selected.includes("th")&&selector.includes(".m-th"))return "";
    if(!c.selected.some(key=>key.startsWith("custom"))&&selector.includes(".glyph img"))return "";
    if(selector.includes("[data-icon] img")&&buttons.every(b=>b.icon!=="custom"))return "";
    if((selector.includes("[data-mono")||selector.includes("[data-plate"))&&dialogs.every(d=>["brand","gray"].includes(d.iconMode)))return "";
    if(selector.includes("[data-gray")&&dialogs.every(d=>d.iconMode!=="gray"))return "";
    const options=[...selector.matchAll(/\[data-(theme|size|style)=(\w+)\]/g)];
    if(options.length&&options.every(([,key,value])=>key==="theme"?c.theme!=="both"&&c.theme!==value:buttons.every(b=>b[key]!==value)))return "";
    const id=/^\.m-(\w+)$/.exec(selector)?.[1];
    if(id&&ids.includes(id)&&!c.selected.includes(id))return "";
    return rule;
  });
}
function serializeWidget(c,words,root,css,open,modal,grid){
  const get=selector=>root.querySelector(selector);
  // Compact exports store only visual differences. Render both looks here,
  // keeping the UI validation and contrast calculation out of the payload.
  if(c.buttonTheme==="both"||c.theme==="both"){
    const nodes=[open.parentElement,open,get(".btn-glow"),modal,grid];
    const symbol=get("[data-icon]");
    function snapshot(mode){
      const light=mode==="light";
      if(c.buttonTheme==="both")paintButton(open,light?c.buttonAlternate:c);
      if(c.theme==="both")paintDialog(modal,grid,light?c.alternate:c,mode);
      return nodes.map(el=>({
        ...Object.fromEntries(Array.from(el.style,key=>[key,el.style.getPropertyValue(key)])),
        ...Object.fromEntries(Array.from(el.attributes).filter(a=>a.name.startsWith("data-")).map(a=>[a.name,a.value]))
      }));
    }
    const dark=snapshot("dark");
    const darkIcon=symbol.cloneNode(true);
    const light=snapshot("light");
    const changes=[];
    nodes.forEach((el,i)=>{
      const diff=[];
      for(const key of new Set([...Object.keys(dark[i]),...Object.keys(light[i])])){
        if(dark[i][key]===light[i][key])continue;
        diff.push([key,dark[i][key],light[i][key]]);
        if(key.startsWith("data-"))el.removeAttribute(key);
        else el.style.removeProperty(key);
      }
      if(diff.length){
        el.dataset.swap=String(i);
        changes.push([i,diff]);
      }
    });
    if(!darkIcon.isEqualNode(symbol)){
      symbol.before(darkIcon);
      for(const [i,el] of [darkIcon,symbol].entries()){
        el.dataset.swap=String(i+5);
        changes.push([i+5,[["hidden",i?"":null,i?null:""]]]);
      }
    }
    words.changes=changes;
  }
  // Move validated design choices into the compact sheet before serialization.
  let index=0;
  for(const node of root.querySelectorAll("[style]")){
    const attr="[data-d=d"+index+"]";
    css+=attr.repeat(3)+"{"+node.style.cssText+"}";
    node.setAttribute("data-d","d"+index++);
    node.removeAttribute("style");
  }
  return [css,root.innerHTML];
}
function minifiedFile(c,labels){
  const base=markup(c).replace(/<style>[\s\S]*?<\/style>/,()=>"<style>"+widgetCSS(c)+"</style>")
    .replace(/\n\s*/g," ").trim();
  // Serialize only the fixed appearance. Share links are created on the host page.
  const html=mountShare(c,base,labels,{doc:document.implementation.createHTMLDocument(),serialize:serializeWidget});
  const links=c.selected.filter(key=>assets.targets[key]).map(key=>[key,...assets.targets[key]]);
  const words={changes:labels.changes,layouts:labels.layouts,copy:labels.copy,done:labels.done,copied:labels.copied,links,filters:labels.filters||undefined};
  const asset=new TextEncoder().encode(JSON.stringify([html,words]));
  const packed=pack85(compress(asset));
  const pin=c.selected.includes("pin");
  const custom=c.selected.some(key=>key.startsWith("custom"));
  const runtime=assets.scripts[(c.theme==="both"||c.buttonTheme==="both"?16:0)+(labels.layouts?8:0)+(labels.filters?4:0)+Number(custom)*2+Number(pin)].replace("ASSET_SIZE",asset.length);
  // Append new fields without shifting previous compact settings.
  const customGrid=c.perRow!==defaults.perRow||c.perColumn!==defaults.perColumn;
  const separate=c.layout!==c.mobileLayout||c.perRow!==c.mobilePerRow||c.perColumn!==c.mobilePerColumn;
  const separateDisplay=c.labels!==c.mobileLabels||c.iconSize!==c.mobileIconSize;
  const styled=Object.entries({...designDefaults,...palettes[c.theme]}).some(([k,v])=>v!==c[k]);
  const fields=assets.fields.slice(0,c.buttonTheme==="both"?50:c.buttonTheme==="light"?49:c.theme==="both"?48:c.outline!==c.accent?47:separateDisplay?46:styled?44:separate?34:customGrid?31:c.iconSize!==defaults.iconSize?29:labels.filters?28:24);
  // A fixed dialog has no alternate palette to include in a two-theme button export.
  const values=fields.map(key=>c[key]??null);
  const config=c.obfuscate?values:Object.fromEntries(values.map((value,i)=>[assets.shortKeys[i],value]));
  return '/*! shareprism.min.js v1.12.0 ' + embedTag(c) + '*/'+runtime+'('+packedMarker+jsData(config)+',"'+packed+'");';
}
function readSettings(raw){
  const lines=raw.split(/\r?\n/);
  for(const prefix of [marker,"const shareStudioV1 = "]){
    const line=lines.find(x=>x.startsWith(prefix));
    if(line)return validated(JSON.parse(line.slice(prefix.length,-1)));
  }
  // Read only the JSON argument. Never execute the imported script or unpack its markup.
  const start=raw.indexOf(packedMarker), end=raw.lastIndexOf(',"');
  if(start<0||end<=start||!raw.trimEnd().endsWith('");'))throw Error();
  const config=JSON.parse(raw.slice(start+packedMarker.length,end));
  const obfuscate=Array.isArray(config);
  if(!config||typeof config!=="object")throw Error();
  const length=Object.keys(config).length;
  if(![24,28,29,31,34,44,46,47,48,49,assets.fields.length].includes(length))throw Error();
  const entries=assets.fields.slice(0,length).map((key,i)=>[key,config[obfuscate?i:assets.shortKeys[i]]]);
  // Compact files omit the language revision. Only migrate the previous default in older exports.
  const legacyLabel=/^\/\*! share\.js v1\.(?:[0-8]\.\d+|9\.0)\s/.test(raw.trimStart());
  const settings=Object.fromEntries(entries);
  if(settings.theme!=="both"&&settings.alternate===null)delete settings.alternate;
  return validated({languageVersion:legacyLabel?2:defaults.languageVersion,minify:true,obfuscate,...settings});
}
function scriptFile(c){
  c=validated(c);
  // Keep the full draft in the private library, never in the published file.
  if(c.icon!=="custom")c.buttonImage="";
  if(c.theme!=="both")delete c.alternate;
  if(c.buttonTheme!=="both")delete c.buttonAlternate;
  else if(c.buttonAlternate.icon!=="custom")c.buttonAlternate.buttonImage="";
  c.custom=c.custom.filter(service=>c.selected.includes(service.id));
  c.order=c.order.filter(id=>ids.includes(id)||c.selected.includes(id));
  const labels={...widgetLabels[c.lang],filters:filters(c)};
  if(!c.native)delete labels.more;
  const desktop=c.layout==="horizontal"?c.perRow:-c.perColumn;
  const mobile=c.mobileLayout==="horizontal"?c.mobilePerRow:-c.mobilePerColumn;
  if(desktop!==mobile||c.labels!==c.mobileLabels||c.iconSize!==c.mobileIconSize){
    labels.layouts=[[desktop,c.labels,c.iconSize],[mobile,c.mobileLabels,c.mobileIconSize]];
  }
  if(c.minify)return minifiedFile(c,labels);
  const header=[
    '/*! SharePrism Studio v1.14.0 | shareprism.js v1.12.0 */',
    '// SharePrism Studio · ' + embedTag(c),
    '(() => {', '"use strict";', marker+jsData(c)+';'
  ];
  if(c.obfuscate){
    return [...header, assets.obfuscated,
      'run(sharePrismV1,`'+markup(c)+'`,'+JSON.stringify(labels)+');',
      '})();',''
    ].join("\n");
  }
  return [
    ...header,
    serviceURL.toString(),serviceLogo.toString(),launcherImage.toString(),shareAddress.toString(),paintButton.toString(),paintDialog.toString(),...(c.theme==="both"||c.buttonTheme==="both"?[followTheme.toString()]:[]),mountShare.toString(),
    'const html = `'+markup(c)+'`;',
    'const words = '+JSON.stringify(labels)+';',
    'const start = () => mountShare(sharePrismV1, html, words);',
    'if (document.body) start();',
    'else document.addEventListener("DOMContentLoaded", start, {once:true});',
    '})();',''
  ].join("\n");
}
for(const id of ["accent","second","ink","fill","outline","surface","tile","line"]){
  const picker=$(id), parent=picker.parentElement, label=parent.textContent;
  const hex=document.createElement("input");
  hex.type="text";hex.className="hex";hex.maxLength=7;hex.autocomplete="off";
  hex.setAttribute("aria-label",label+" hex color");
  const box=document.createElement("div");
  box.className="palette";
  parent.replaceWith(box);
  box.append(parent,hex);
  hex.oninput=()=>{
    if(!/^#?[0-9a-f]{6}$/i.test(hex.value))return;
    picker.value="#"+hex.value.replace("#","");
    picker.dispatchEvent(new Event("input"));
  };
  hex.onblur=()=>hex.value=picker.value;
}
function sync(){
  editingLight=false;
  iconRequest++;
  controls.forEach(k=>{
    const el=$(k),value=state[setting(k)];
    if(el.type==="checkbox")el.checked=value;else el.value=value;
  });
}
function list(){
  const rows=state.order.map((key,i)=>{
    const tpl=document.createElement("template");
    const custom=state.custom.find(s=>s.id===key);
    if(!custom)tpl.innerHTML=assets.cards[key];
    const svg=custom?serviceLogo(document,custom):tpl.content.querySelector("svg");
    const name=custom?custom.name:tpl.content.textContent.trim();
    const row=document.createElement("div");
    row.className="service";
    row.dataset.key=key;
    row.draggable=true;
    row.innerHTML='<i class="grip">'+icons["grip-vertical"]+'</i><strong></strong>';
    const slot=document.createElement("i");
    slot.className="brand";
    slot.setAttribute("aria-hidden","true");
    slot.append(svg);
    row.querySelector("strong").before(slot);
    row.querySelector("strong").textContent=name;
    if(custom){
      const edit=document.createElement("button");
      edit.className="editService";
      edit.title="Edit "+name;
      edit.setAttribute("aria-label",edit.title);
      edit.innerHTML=icons.pencil;
      edit.onclick=()=>editService(custom);
      row.append(edit);
    }
    for(const delta of [-1,1]){
      const button=document.createElement("button");
      button.innerHTML=icons[delta<0?"arrow-up":"arrow-down"];
      button.title="Move "+name+(delta<0?" earlier":" later");
      button.setAttribute("aria-label",button.title);
      button.disabled=i+delta<0 || i+delta>=state.order.length;
      button.dataset.move=delta;
      button.onclick=()=>move(key,i+delta,delta);
      row.append(button);
    }
    const switcher=document.createElement("input");
    switcher.type="checkbox";
    switcher.setAttribute("role","switch");
    switcher.setAttribute("aria-label",name);
    switcher.checked=state.selected.includes(key);
    row.classList.toggle("off",!switcher.checked);
    switcher.onchange=()=>{
      if(!switcher.checked&&!state.copy&&state.selected.length===1){
        switcher.checked=true; notify("Keep at least one service or “Direct link” enabled.");return;
      }
      state.selected=switcher.checked?[...state.selected,key]:state.selected.filter(k=>k!==key);
      row.classList.toggle("off",!switcher.checked);
      refresh();
    };
    row.append(switcher);
    row.ondragstart=e=>{dragged=key;e.dataTransfer.setData("text/plain",key);e.dataTransfer.effectAllowed="move"};
    row.ondragover=e=>{if(dragged){e.preventDefault();row.classList.add("target")}};
    row.ondragleave=()=>row.classList.remove("target");
    row.ondrop=e=>{e.preventDefault();row.classList.remove("target");if(dragged)move(dragged,i);dragged=""};
    row.ondragend=()=>{dragged="";document.querySelectorAll(".target").forEach(r=>r.classList.remove("target"))};
    return row;
  });
  $("list").replaceChildren(...rows);
}
function move(id,index,delta){
  const arr=state.order;
  arr.splice(arr.indexOf(id),1);
  arr.splice(index,0,id);
  list();
  refresh();
  if(delta){
    const r=$("list").children[index];
    const btn=r.querySelector('[data-move="'+delta+'"]');
    (btn.disabled?r.querySelector("[data-move]:enabled"):btn).focus();
    $("moveStatus").textContent=r.querySelector("strong").textContent+" moved to position "+(index+1)+" of "+arr.length+".";
  }
}
function changed(on){
  opened=on;
  const btn=$("flip");
  btn.textContent=on?"Show button":"Show dialog";
  btn.setAttribute("aria-label",btn.textContent);
  btn.dataset.open=String(on);
}
function preview(){
  if(!frameReady)return;
  const doc=$("frame").contentDocument;
  changed(opened);
  const config={...state,theme:activeMode(),buttonTheme:buttonMode()};
  for(const key of appearanceKeys)config[key]=activeLook()[key];
  for(const key of buttonKeys)config[key]=buttonLook()[key];
  if(editingMobile)for(const [field,mobile] of Object.entries(mobileKeys))config[field]=state[mobile];
  mountShare(config,markup(config),{...widgetLabels[state.lang],filters:filters(state)},{
    doc,open:opened,change:changed,inspect(url){
      $("url").textContent=url;$("inspect").showModal();
    }
  });
}
// Display each filter in isolation, using the same URL logic as the widget.
function initFilterHelp(){
  let active=null,hideTimer;
  function hide(){
    clearTimeout(hideTimer);
    if(!active)return;
    active.tip.hidden=true;
    active.button.removeAttribute("data-visible");
    active=null;
  }
  function position(){
    if(!active)return;
    const {button,tip}=active;
    const rect=button.getBoundingClientRect();
    const view=window.visualViewport;
    const top=view?.offsetTop||0,left=view?.offsetLeft||0;
    const width=view?.width||document.documentElement.clientWidth;
    const height=view?.height||window.innerHeight;
    if(!rect.width||rect.bottom<=top||rect.top>=top+height)return hide();
    tip.style.maxWidth=Math.max(0,width-24)+"px";
    const above=rect.top-top-18,below=top+height-rect.bottom-18;
    const up=below<tip.scrollHeight+2 && above>below;
    tip.style.maxHeight=Math.max(0,up?above:below)+"px";
    const centered=rect.left+(rect.width-tip.offsetWidth)/2;
    tip.style.left=Math.max(left+12,Math.min(centered,left+width-tip.offsetWidth-12))+"px";
    tip.style.top=(up?rect.top-6-tip.offsetHeight:rect.bottom+6)+"px";
  }
  for(const button of document.querySelectorAll(".filterHelp")){
    const tip=$(button.getAttribute("aria-describedby"));
    const field=button.closest(".filterRow").querySelector("input").id;
    const [before,after]=tip.querySelectorAll("code");
    after.textContent=shareAddress(before.textContent,filters({...legacyPrivacy,[field]:true}));
    function show(){
      hide();
      active={button,tip};
      button.setAttribute("data-visible","");
      tip.hidden=false;
      position();
    }
    function leave(e){
      if(e.pointerType==="touch"||active?.button!==button)return;
      clearTimeout(hideTimer);
      hideTimer=setTimeout(hide,160);
    }
    // Hiding a tooltip can reveal a different icon beneath a stationary pointer.
    button.onpointermove=e=>{
      if(e.pointerType==="touch")return;
      if(active?.button===button)clearTimeout(hideTimer);
      else show();
    };
    button.onpointerleave=tip.onpointerleave=leave;
    tip.onpointerenter=()=>clearTimeout(hideTimer);
    let dismissOnTap=false;
    button.onpointerdown=e=>{dismissOnTap=e.pointerType==="touch"&&active?.button===button};
    button.onfocus=show;
    button.onblur=()=>{if(active?.button===button)hide()};
    button.onclick=e=>{
      if(e.detail && dismissOnTap)hide();
      else show();
    };
  }
  function dismiss(){
    if(!active)return false;
    hide();
    return true;
  }
  document.addEventListener("keydown",e=>{if(e.key==="Escape")dismiss()});
  document.addEventListener("pointerdown",e=>{
    if(active&&!active.button.contains(e.target)&&!active.tip.contains(e.target))hide();
  },true);
  window.addEventListener("blur",hide);
  window.addEventListener("scroll",position);
  window.addEventListener("resize",position);
  window.visualViewport?.addEventListener("resize",position);
  window.visualViewport?.addEventListener("scroll",position);
  return dismiss;
}
const dismissFilterHelp=initFilterHelp();
const syncDropdowns=initDropdowns();
let iconRequest=0;
function setButtonImage(image){
  const look=buttonLook();
  look.buttonImage=image;
  look.icon=image?"custom":"";
  $("icon").value=look.icon;
  opened=false;
  refresh();
}
$("uploadIcon").onclick=()=>$("iconFile").click();
$("removeIcon").onclick=()=>{iconRequest++;setButtonImage("")};
$("iconFile").onchange=async()=>{
  const file=$("iconFile").files[0];
  $("iconFile").value="";
  if(!file)return;
  const request=++iconRequest;
  try{
    const image=await readButtonImage(file);
    if(request===iconRequest)setButtonImage(image);
  }catch(error){if(request===iconRequest)notify(error.message)}
};
function loadButtonAppearance(){
  iconRequest++;
  const look=buttonLook();
  for(const key of buttonKeys){
    const el=$(key);
    if(el.type==="checkbox")el.checked=look[key];else el.value=look[key];
  }
}
function selectButtonTheme(next){
  const wasLight=buttonMode()==="light";
  if((state.buttonTheme==="light")!==(next==="light")){
    for(const key of buttonKeys)[state[key],state.buttonAlternate[key]]=[state.buttonAlternate[key],state[key]];
  }
  if(next==="both")editingLight=wasLight;
  state.buttonTheme=next;
  loadButtonAppearance();loadAppearance();
}
for(const light of [false,true]){
  $(light?"editButtonLight":"editButtonDark").onclick=()=>{
    editingLight=light;
    loadButtonAppearance();loadAppearance();opened=false;refresh();
  };
}
$("resetButtonColors").onclick=()=>{
  Object.assign(buttonLook(),buttonColors[buttonMode()]);
  loadButtonAppearance();opened=false;refresh();
};
// Both keeps the dark settings at the top level and light settings in alternate.
// A fixed export carries only the chosen appearance. Templates retain both.
function selectTheme(next){
  const wasLight=activeMode()==="light";
  if((state.theme==="light")!==(next==="light")){
    for(const key of appearanceKeys)[state[key],state.alternate[key]]=[state.alternate[key],state[key]];
  }
  if(next==="both")editingLight=wasLight;
  state.theme=next;
  loadAppearance();loadButtonAppearance();
}
function loadAppearance(){
  for(const key of appearanceKeys)$(key).value=activeLook()[key];
}
for(const light of [false,true]){
  $(light?"editLight":"editDark").onclick=()=>{
    editingLight=light;
    loadAppearance();loadButtonAppearance();opened=true;refresh();
  };
}
$("resetColors").onclick=()=>{
  Object.assign(activeLook(),palettes[activeMode()]);
  loadAppearance();opened=true;refresh();
};
// A profile exposes only its own scalar settings. Undo is local to this draft
// and expires when the two versions diverge or the profile becomes inactive.
function copySettings({id,label,names,current,profile,show,enabled=()=>true}){
  const button=$(id);
  let undo=null;
  function read(side){
    const {record,fields}=profile(side);
    return fields.map(key=>record[key]);
  }
  function write(side,values){
    const {record,fields}=profile(side);
    fields.forEach((key,i)=>record[key]=values[i]);
  }
  function matches(){
    const other=read(true);
    return read(false).every((value,i)=>value===other[i]);
  }
  function update(){
    if(undo&&(undo.draft!==state||!enabled()||!matches()))undo=null;
    const canUndo=undo&&undo.side===current();
    const target=names[Number(!current())];
    const text=canUndo?"Undo copy":"Copy to "+target;
    if(button.lastElementChild.textContent!==text||!button.title){
      button.firstElementChild.innerHTML=icons[canUndo?"rotate-ccw":"copy"];
      button.lastElementChild.textContent=text;
      button.title=canUndo?"Restore the previous "+label.toLowerCase():
        "Copy the current "+label.toLowerCase()+" to "+target;
    }
  }
  button.onclick=()=>{
    if(!enabled())return;
    let side=current();
    if(undo&&undo.side===side){
      write(side,undo.values);
      undo=null;
      notify(label+" restored.");
    }else{
      if(matches()){notify("Both "+label.toLowerCase()+"s already match.");return}
      const source=read(side);
      side=!side;
      undo={draft:state,side,values:read(side)};
      write(side,source);
      notify(label+" copied to "+names[Number(side)]+".");
    }
    show(side);
    refresh();
  };
  return update;
}
function themeCopy(component,themeKey,alternateKey,fields){
  return copySettings({
    id:"copy"+component+"Theme",label:component+" appearance",names:["Dark","Light"],
    enabled:()=>state[themeKey]==="both",current:()=>editingLight,
    profile:light=>({record:light?state[alternateKey]:state,fields}),
    show(light){
      editingLight=light;
      loadButtonAppearance();loadAppearance();
      opened=component==="Dialog";
    }
  });
}
const updateButtonCopy=themeCopy("Button","buttonTheme","buttonAlternate",buttonKeys);
const updateDialogCopy=themeCopy("Dialog","theme","alternate",appearanceKeys);
// Copy both stored limits, including the inactive direction. The preview may
// show fewer buttons than the saved limit on narrow screens.
const updateLayoutCopy=copySettings({
  id:"copyLayout",label:"Layout",names:["Desktop","Mobile"],current:()=>editingMobile,
  profile:mobile=>({record:state,fields:mobile?Object.values(mobileKeys):Object.keys(mobileKeys)}),
  show(mobile){selectDevice(mobile);opened=true}
});
function growText(el){
  const lines=el.value.split("\n").length;
  el.rows=lines===1?1:Math.min(9,Math.max(3,lines+1));
}
for(const field of [$("title"),$("sub")]){
  field.onkeydown=e=>{
    if(e.key!=="Enter"||!(e.ctrlKey||e.metaKey)||e.isComposing)return;
    e.preventDefault();
    if(field.value.length-(field.selectionEnd-field.selectionStart)>=field.maxLength){
      notify("Text limit reached. Shorten the text to add a line break.");return;
    }
    field.setRangeText("\n",field.selectionStart,field.selectionEnd,"end");
    field.dispatchEvent(new Event("input",{bubbles:true}));
  };
}
function layoutControls(){
  updateLayoutCopy();
  syncDropdowns();
  const vertical=state[setting("layout")]==="vertical";
  $("perRow").parentElement.hidden=vertical;
  $("perColumn").parentElement.hidden=!vertical;
  const count=state.selected.length+Number(state.copy)+Number(state.native);
  const win=$("frame").contentWindow;
  const width=win?.innerWidth||390;
  const room=win?.innerHeight<=560?12:Math.min(20,Math.max(10,width*.027));
  const gap=win?.innerHeight<=560?6:8;
  const available=width-16-2*(room+Number(activeLook().stroke));
  const minimum=state[setting("labels")]==="show"?165:44;
  const across=Math.max(1,Math.floor((available+gap)/(minimum+gap)));
  $("perColumn").max=count;
  $("perRow").max=Math.min(count,across);
  for(const key of ["perColumn","perRow"]){
    const el=$(key);
    if(document.activeElement!==el||el.valueAsNumber>+el.max)
      el.value=Math.min(state[setting(key)],+el.max);
  }
  const key=vertical?"perColumn":"perRow";
  const max=+$(key).max, saved=state[setting(key)];
  $("flowHint").textContent=(editingMobile?"Below 768 px. ":"From 768 px. ")+
    (vertical?"Fill columns from top to bottom. ":"Fill rows from left to right. ")+
    (saved>max?"Saved limit "+saved+". ":"")+
    "Preview fits up to "+max+" per "+(vertical?"column.":"row.")+
    (state[setting("labels")]==="auto"?" Narrow buttons show icons only.":"");
}
new ResizeObserver(layoutControls).observe($("frame"));
function refresh(){
  updateButtonCopy();updateDialogCopy();
  layoutControls();
  $("stripTracking").disabled=$("stripSensitive").disabled=state.stripQuery;
  $("safeExample").textContent=shareAddress("https://example.org/post?id=42&utm_source=blog&token=sample#intro",filters(state));
  $("showNative").checked=state.native;
  $("showCopy").checked=state.copy;
  $("count").textContent=state.selected.length+" active";
  const look=buttonLook();
  $("buttonVariants").hidden=state.buttonTheme!=="both";
  $("editButtonDark").setAttribute("aria-pressed",String(!editingLight));
  $("editButtonLight").setAttribute("aria-pressed",String(editingLight));
  $("buttonAppearanceHeading").textContent=state.buttonTheme==="both"?(editingLight?"Light appearance":"Dark appearance"):"Appearance";
  $("widthOut").textContent=look.width+" px";
  $("radiusOut").textContent=look.radius+" px";
  for(const key of ["title","sub"])growText($(key));
  $("iconSample").hidden=$("removeIcon").hidden=!look.buttonImage;
  $("iconSample").style.backgroundColor=look.fill;
  $("iconSample").replaceChildren(...(look.buttonImage?[launcherImage(document,look)]:[]));
  $("uploadIcon").lastChild.textContent=look.buttonImage?"Replace icon":"Upload icon";
  $("customSub").hidden=state.subMode!=="custom";
  $("copyLabel").hidden=!state.copy;
  $("variants").hidden=state.theme!=="both";
  $("editDark").setAttribute("aria-pressed",String(!editingLight));
  $("editLight").setAttribute("aria-pressed",String(editingLight));
  $("appearanceHeading").textContent=state.theme==="both"?(editingLight?"Light appearance":"Dark appearance"):"Appearance";
  $("outline").closest(".palette").hidden=look.style!=="line";
  $("secondLabel").parentElement.hidden=look.style!=="neon"&&look.hover!=="glow";
  $("animLabel").hidden=look.style!=="neon"||look.hover==="glow";
  document.querySelectorAll(".palette").forEach(box=>{
    const hex=box.querySelector(".hex");
    if(document.activeElement!==hex)hex.value=box.querySelector("input[type=color]").value;
  });
  saveDraft();
  preview();
}
function exportName(config){
  return config.minify?"shareprism.min.js":"shareprism.js";
}
function embedTag(config){
  return '<script src="./'+exportName(config)+'" defer><'+'/script>';
}
function updateExportName(){
  const name=exportName(state);
  for(const el of document.querySelectorAll("[data-export-name]"))el.textContent=name;
  $("download").title="Download "+name;
  $("download").setAttribute("aria-label",$("download").title);
  $("tag").textContent=embedTag(state);
}
function saveDraft(){
  updateExportName();
  $("compactInfo").hidden=!state.obfuscate;
  if($("autosave").checked){
    try{localStorage.setItem(storeKey,JSON.stringify({...state,templateId:activeId}))}
    catch{$("autosave").checked=false;notify("Autosave failed. Download the file to keep your changes.")}
  }
  updateLibraryStatus();
}
function tab(id){
  $("backLayout").hidden=true;
  document.querySelectorAll("[data-tab]").forEach(b=>{
    const active=b.dataset.tab===id;
    b.setAttribute("aria-pressed",active);
    $(b.dataset.tab).hidden=!active;
  });
  opened=id!=="button";
  preview();
  if(matchMedia("(max-width:800px)").matches){
    document.querySelector(id==="button"?".preview":".edit").scrollIntoView({block:"start"});
  }
}
for(const k of controls){
  const el=$(k);
  el.addEventListener("input",()=>{
    if(k==="copy"&&!el.checked&&!state.selected.length){
      el.checked=true;notify("Select at least one service first.");return;
    }
    let v=el.type==="checkbox"?el.checked:["range","number"].includes(el.type)?el.valueAsNumber:el.value;
    if(el.type==="number"&&(!Number.isSafeInteger(v)||v<1))return;
    if(el.type==="number"&&v>+el.max){v=+el.max;el.value=v}
    if(k==="icon"){
      iconRequest++;
      if(v==="custom"&&!buttonLook().buttonImage){
        el.value=buttonLook().icon;syncDropdowns();$("iconFile").click();return;
      }
    }
    if(k==="theme")selectTheme(v);
    if(k==="buttonTheme")selectButtonTheme(v);
    if(k==="lang"){
      for(const field of ["heading","title","copyText"]){
        if(state[field]===language[state.lang][field]){
          state[field]=language[v][field];$(field).value=state[field];
        }
      }
    }
    const target=appearanceKeys.includes(k)?activeLook():buttonKeys.includes(k)?buttonLook():state;
    target[setting(k)]=el.required&&!v.trim()?language[state.lang][k]:v;
    if(k==="obfuscate"||k==="minify"){
      saveDraft();
      if($("sourceDialog").open)renderSource();
      return;
    }
    opened=!$("button").contains(el);
    refresh();
  });
  if(el.required||el.type==="number")el.addEventListener("blur",()=>{
    if(el.type==="number")el.value=Math.min(state[setting(k)],+el.max);
    else{el.value=state[k];if(el.type==="textarea")growText(el)}
  });
}
for(const [shortcut,control] of [["showNative","native"],["showCopy","copy"]]){
  $(shortcut).addEventListener("change",()=>{
    $(control).checked=$(shortcut).checked;
    $(control).dispatchEvent(new Event("input"));
    $(shortcut).checked=state[control];
  });
}
document.querySelectorAll("[data-svg]").forEach(el=>el.innerHTML=icons[el.dataset.svg]);
const sectionButtons=Array.from(document.querySelectorAll("[data-tab]"));
sectionButtons.forEach((b,index)=>{
  b.setAttribute("aria-controls",b.dataset.tab);
  b.onclick=()=>tab(b.dataset.tab);
  b.onkeydown=e=>{
    const n=sectionButtons.length;
    const dest={ArrowLeft:(index+n-1)%n,ArrowRight:(index+1)%n,Home:0,End:n-1}[e.key];
    if(dest===undefined)return;
    e.preventDefault();
    sectionButtons[dest].focus();sectionButtons[dest].click();
  };
});
const systemTheme=matchMedia("(prefers-color-scheme: dark)");
let appearance=null;
function setAppearance(value){
  appearance=["light","dark"].includes(value)?value:null;
  const dark=appearance?appearance==="dark":systemTheme.matches;
  document.documentElement.dataset.appearance=dark?"dark":"light";
  $("appearance").setAttribute("aria-pressed",String(dark));
  $("appearance").title=dark?"Dark mode is on. Switch to light mode.":"Light mode is on. Switch to dark mode.";
  $("appearance").firstElementChild.innerHTML=icons[dark?"sun":"moon"];
}
try{setAppearance(localStorage.getItem(appearanceKey))}catch{setAppearance(null)}
systemTheme.addEventListener("change",()=>{if(!appearance)setAppearance(null)});
$("appearance").onclick=()=>{
  setAppearance(document.documentElement.dataset.appearance==="dark"?"light":"dark");
  try{localStorage.setItem(appearanceKey,appearance)}
  catch{notify("Theme changed for this session only.")}
};
function openGuide(section){
  const guide=$("guide");
  for(const item of guide.querySelectorAll("details"))item.open=item.id===section;
  guide.showModal();guide.scrollTop=0;
  if(section)$(section).querySelector("summary").focus();
}
$("guideLink").onclick=$("help").onclick=()=>openGuide(null);
$("changesLink").onclick=()=>openGuide("changes");
$("closeGuide").onclick=()=>$("guide").close();
const deviceSwitches={desktop:false,phone:true,layoutDesktop:false,layoutMobile:true};
function selectDevice(mobile){
  editingMobile=mobile;
  $("frame").classList.toggle("phone",mobile);
  for(const [name,target] of Object.entries(deviceSwitches))$(name).setAttribute("aria-pressed",target===mobile);
  for(const key of Object.keys(mobileKeys))$(key).value=state[setting(key)];
}
for(const [id,mobile] of Object.entries(deviceSwitches))$(id).onclick=()=>{
  selectDevice(mobile);
  if(id.startsWith("layout"))opened=true;
  layoutControls();
  preview();
};
$("flip").onclick=()=>{opened=!opened;preview()};
$("reset").onclick=()=>{
  $("resetDialog").returnValue="";
  $("resetDialog").showModal();
};
$("resetDialog").onclose=()=>{
  if($("resetDialog").returnValue!=="reset")return;
  useConfig(defaults);notify("Settings reset.");
};
function downloadScript(code){
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([code],{type:"text/javascript;charset=utf-8"}));
  link.download=exportName(state);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
$("download").onclick=()=>downloadScript(scriptFile(state));

const sourceDialog=$("sourceDialog"), sourceCode=$("sourceCode");
let copyRequest=0;
function renderSource(){
  copyRequest++;
  $("copyStatus").textContent="";
  sourceCode.value=scriptFile(state);
  sourceCode.setSelectionRange(0,0);
  sourceCode.scrollTop=sourceCode.scrollLeft=0;
  $("sourceSize").textContent=(new Blob([sourceCode.value]).size/1024).toFixed(1)+" KiB";
}
$("viewJS").onclick=$("showSource").onclick=()=>{
  renderSource();
  $("sourceOptions").append($("outputSettings"));
  sourceDialog.showModal();
};
$("closeSource").onclick=()=>sourceDialog.close();
sourceDialog.onclose=()=>{
  copyRequest++;
  $("showSource").before($("outputSettings"));
  sourceCode.value="";
};
$("saveSource").onclick=()=>downloadScript(sourceCode.value);
$("copyJS").onclick=async()=>{
  const request=++copyRequest;
  try{
    await navigator.clipboard.writeText(sourceCode.value);
    if(request===copyRequest)$("copyStatus").textContent="JavaScript copied.";
  }catch{
    if(request!==copyRequest)return;
    sourceCode.focus();
    sourceCode.select();
    $("copyStatus").textContent="Code selected. Use your device’s Copy command.";
  }
};
$("load").onclick=()=>$("file").click();
$("file").onchange=async()=>{
  const file=$("file").files[0];
  if(!file)return;
  $("file").value="";
  try{
    if(file.size>16*1024*1024)throw Error();
    const raw=await file.text();
    const data=readSettings(raw);
    if(!mayReplaceDraft())return;
    useConfig(data);notify("Settings imported.");
  }catch(error){
    notify(error.message?.match(/HTTPS|SVG|share URL/i)?error.message:"Choose a JavaScript file exported by SharePrism Studio.");
  }
};
$("copyEmbed").onclick=$("copyTag").onclick=async()=>{
  const tag=$("tag").textContent;
  try{await navigator.clipboard.writeText(tag);notify("Embed code copied.")}
  catch{prompt("Copy embed code",tag)}
};
function jumpTo(target){
  target.focus({preventScroll:true});
  target.scrollIntoView({block:"start"});
}
$("jump").onclick=$("previewLayout").onclick=()=>{
  $("backLayout").hidden=$("dialog").hidden;
  jumpTo($("livePreview"));
};
$("backLayout").onclick=()=>{
  $("backLayout").hidden=true;
  jumpTo($("previewLayout"));
};
function initFrame(){
  const doc=$("frame").contentDocument;
  if(doc.body.dataset.ready)return;
  doc.body.dataset.ready="yes";
  // Keep the preview independent of browser darkening and the editor theme.
  doc.documentElement.style.colorScheme="only light";
  doc.body.style.cssText="margin:0;display:grid;align-items:center;min-height:100vh;grid-template-columns:minmax(0,1fr)";
  doc.addEventListener("keydown",event=>{if(event.key==="Escape"&&!dismissFilterHelp()&&opened){opened=false;preview()}});
  frameReady=true;preview();
}
initLibrary();
initServiceEditor();
selectDevice(matchMedia("(width < 768px)").matches);
sync();list();refresh();
$("frame").addEventListener("load",initFrame,{once:true});
if($("frame").contentDocument?.body)initFrame();
