import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AudioManager } from '../../src/audio/audioManager';
class Media {
 static instances: Media[]=[]; volume=0; loop=false; paused=true; onerror:(()=>void)|null=null;
 play=vi.fn(async()=>{this.paused=false;}); pause=vi.fn(()=>{this.paused=true;});load=vi.fn();removeAttribute=vi.fn();
 constructor(public src:string){Media.instances.push(this);}
}
let manager: AudioManager;
beforeEach(()=>{vi.useFakeTimers();Media.instances=[];vi.stubGlobal('Audio',Media);vi.stubGlobal('window',{});vi.stubGlobal('localStorage',{getItem:()=>null,setItem:vi.fn()});manager=new AudioManager();});
afterEach(()=>{manager.dispose();vi.useRealTimers();vi.unstubAllGlobals();});
it('background tracks duck independently, recover volumes, stop and resume without overlaps', async()=>{
 manager.playScene('interrogation');manager.playEnvironment('office');expect(Media.instances).toHaveLength(0);
 await manager.unlock();vi.advanceTimersByTime(1000);
 const [music,env]=Media.instances;expect(music.volume).toBeCloseTo(.35);expect(env.volume).toBeCloseTo(.38);
 manager.setVoiceActive(true);vi.advanceTimersByTime(1000);expect(music.volume).toBeCloseTo(.0875);expect(env.volume).toBeCloseTo(.19);
 manager.setEnvironmentVolume(.4);manager.setVoiceActive(false);vi.advanceTimersByTime(1000);expect(env.volume).toBeCloseTo(.4);
 manager.setEnabled(false);expect(Media.instances.every(m=>m.paused)).toBe(true);
 manager.setEnabled(true);await Promise.resolve();vi.advanceTimersByTime(1000);expect(Media.instances).toHaveLength(2);expect(env.paused).toBe(false);
 manager.setHidden(true);expect(Media.instances.every(m=>m.paused)).toBe(true);
 manager.setHidden(false);await Promise.resolve();manager.playEnvironment('home');expect(env.paused).toBe(true);expect(Media.instances).toHaveLength(3);
 manager.playScene(null);expect(Media.instances.every(m=>m.paused)).toBe(true);
});
