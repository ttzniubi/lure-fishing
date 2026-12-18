package cn.lurefishing.app;

import android.nfc.cardemulation.HostApduService;
import android.os.Bundle;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

// One non-payment SELECT command, limited to the foreground invite.
public class ReefCard extends HostApduService {
 static final byte[] SELECT={0,(byte)0xA4,4,0,8,(byte)0xF0,0x4C,0x55,0x52,0x45,0x23,0x15,0x09};
 static volatile String invite="";
 @Override public byte[] processCommandApdu(byte[] cmd, Bundle extras){
  String s=invite;
  if(!s.matches("[DR][0-9A-F]{10}")||cmd==null||cmd.length<SELECT.length||cmd.length>SELECT.length+1||!Arrays.equals(Arrays.copyOf(cmd,SELECT.length),SELECT))return new byte[]{0x6a,(byte)0x82};
  byte[] r=Arrays.copyOf(s.getBytes(StandardCharsets.US_ASCII),13);
  r[11]=(byte)0x90;r[12]=0;
  return r;
 }
 @Override public void onDeactivated(int reason){}
}
