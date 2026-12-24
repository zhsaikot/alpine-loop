// Preserve the spelling given by the player across different scripts.
export function recall(history,question){
 const q=question.trim().replace(/[?!.।]+$/u,'').trim()
 const english=/^(?:what(?:'s| is) my name|do you remember my name)$/i.test(q)
 if(!english&&!/^(?:আমার নাম(?:টা)? (?:মনে আছে|কী|কি)|amar na+m(?:ta)? (?:mone (?:ache|ase|achhe)|ki))$/iu.test(q))return
 for(let i=history.length-2;i>=1;i-=2){
  const line=history[i]
  const match=line.match(/(?:^|[,!।.]\s*)(?:আমার নাম|amar na+m|my name is|call me)\s+([\p{L}\p{M}-]+(?:\s+[\p{L}\p{M}-]+)?)(?=\s*[,!.।]|$)/iu)
    ||line.match(/(?:^|[,!]\s*)(?:[Aa]mi|I am|I'm)\s+([A-Z][a-z]+)(?=[.!,]|$)/)
  if(match&&!/^(ki|কী|কি|মনে আছে|mone ache|mone ase)$/iu.test(match[1]))return english?'You told me your name is '+match[1]+'.':'হ্যাঁ, মনে আছে! তোমার নাম '+match[1]+'।'
 }
}
