import { crc32, deflateRawSync } from 'node:zlib';

// A deterministic ZIP32 subset for small, internally named, regular files.
// Fixed DOS date, no extra fields, comments, attributes or data descriptors.
export function zip(files) {
  const entries=[], directory=[];
  let offset=0;
  if(files.size>1000) throw Error('Too many package files');
  for(const [name,bytes] of files) {
    if(!/^[a-zA-Z0-9_.\/-]{1,200}$/.test(name) || name.split('/').some(part=>!part || part==='.' || part==='..'))
      throw Error('Invalid archive path');
    if(bytes.length>4*1024*1024 || offset>16*1024*1024) throw Error('Package size limit exceeded');
    const path=Buffer.from(name);
    const compressed=deflateRawSync(bytes);
    const local=Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20,4);
    local.writeUInt16LE(8,8);
    local.writeUInt16LE(33,12); // 1980-01-01
    local.writeUInt32LE(crc32(bytes),14);
    local.writeUInt32LE(compressed.length,18);
    local.writeUInt32LE(bytes.length,22);
    local.writeUInt16LE(path.length,26);
    entries.push(local,path,compressed);

    const central=Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(20,4);
    local.copy(central,6,4);
    central.writeUInt32LE(offset,42);
    directory.push(central,path);
    offset+=local.length+path.length+compressed.length;
  }
  const index=Buffer.concat(directory);
  const end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(files.size,8);
  end.writeUInt16LE(files.size,10);
  end.writeUInt32LE(index.length,12);
  end.writeUInt32LE(offset,16);
  return Buffer.concat([...entries,index,end]);
}
