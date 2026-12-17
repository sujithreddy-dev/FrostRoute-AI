import {analyze,answer} from '../../../shared/insights/engine.js'

export function contextFor(s){
  const {stats,recommendations}=analyze(s)
  return {metrics:stats,disruptions:s.activeDisruptions.map(({kind,severity,vehicleIds})=>({kind,severity,vehicleIds})),
    recommendations:recommendations.map(({action,id,severity,impact})=>({action,id,severity,impact}))}
}

export class LocalInsightsProvider {
  mode='Local Decision Engine'
  report(s){return analyze(s)}
  answer(s,question){return answer(s,question)}
  async explain(s){return {mode:this.mode,text:this.report(s).summary}}
}

// Future authenticated backend client only. No AWS SDK or credentials in the UI.
export class BedrockInsightsProvider extends LocalInsightsProvider {
  constructor(client){super();this.client=client}
  async explain(s){
    try{
      const response=await this.client?.post('/insights/explain',contextFor(s))
      const text=response?.data?.data?.explanation
      if(typeof text==='string'&&text.trim())return {mode:'Amazon Bedrock',text}
    }catch{
      // Decisions and forecasts remain available offline.
    }
    return super.explain(s)
  }
}

export const insights=new LocalInsightsProvider()
