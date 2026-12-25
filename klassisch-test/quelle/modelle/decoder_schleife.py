# Baut aus homrs Decoder (ein Schritt je Aufruf) ein Modell, das die ganze Zeichenfolge in einem Aufruf liest.
import onnx,sys,copy
from onnx import helper as h,TensorProto as T,numpy_helper as nh
import numpy as np
src,dst=sys.argv[1:3];m=onnx.load(src);g=m.graph
C=lambda n,a:nh.from_array(np.array(a),n)
kv=[n for n in g.node if any('/to_k/' in o or '/to_v/' in o for o in n.output) and ('MatMul' in n.output[0]) or n.output[0]=='context_quantized']
mh=[n for n in g.node if n.op_type=='MultiHeadAttention'];quer=[n for n in mh if '/to_k/' in n.input[1]]
assert len(mh)==16 and len(quer)==8
# nur die Knoten, die ausschliesslich vom Kontext abhängen
abh={'context'};init={i.name for i in g.initializer};kvn=[]
for n in g.node:
    e=[x for x in n.input if x and x not in init]
    if e and all(x in abh for x in e): kvn.append(n);abh.update(n.output)
main=[];mi=[];need=set()
for p,c in(('A/','context'),('B/','ctx0')):
    for n in kvn:
        q=copy.deepcopy(n);q.name=p+q.name
        for i,x in enumerate(q.input): q.input[i]=c if x=='context' else (x if x in init else p+x);need|={x} if x in init else set()
        for i,x in enumerate(q.output): q.output[i]=p+x
        main.append(q)
mi+=[C('s0',np.array([0],np.int64)),C('s1',np.array([1],np.int64)),C('ax1',np.array([1],np.int64)),C('sh4',np.array([1,-1,8,64],np.int64))]
main.insert(0,h.make_node('Slice',['context','s0','s1','ax1'],['ctx0']))
tot={}
for k,n in enumerate(quer):
    for w,x in(('K',n.input[1]),('V',n.input[2])):
        for p in'AB': main+=[h.make_node('Reshape',[p+'/'+x,'sh4'],[f'{p}{w}{k}r']),h.make_node('Transpose',[f'{p}{w}{k}r'],[f'{p}{w}{k}'],perm=[0,2,1,3])]
        main.append(h.make_node('Concat',[f'A{w}{k}',f'B{w}{k}'],[f'{w}{k}'],axis=2))
    tot[n.output[1]]=f'K{k}'
kn={id(n) for n in kvn};B=[]
B+=[h.make_node('Reshape',['it','s1b'],['cache_len']),h.make_node('Cast',['it'],['itf'],to=T.FLOAT),h.make_node('Add',['itf','eps'],['ite']),h.make_node('Log',['ite'],['itl']),h.make_node('Reshape',['itl','sh1111'],['itr']),h.make_node('Concat',['null1280','itr'],['bias'],axis=3)]
bi=[C('s1b',np.array([1],np.int64)),C('eps',np.float32(1e-30)),C('sh1111',np.array([1,1,1,1],np.int64)),C('null1280',np.zeros((1,1,1,1280),np.float32)),C('sh11',np.array([1,1],np.int64)),C('shm',np.array([-1],np.int64)),C('eos',np.int64(2)),C('skal',np.array([],np.int64))]
self_=[]
for n in g.node:
    if id(n) in kn: continue
    q=copy.deepcopy(n)
    if q.op_type=='MultiHeadAttention':
        if n.input[1] in abh:
            k=[x.name for x in quer].index(n.name);del q.input[:];q.input.extend([n.input[0],f'K{k}',f'V{k}','','','bias']);o=n.output[0];del q.output[:];q.output.append(o)
        else: self_.append((n.input[6],n.output[1]));self_.append((n.input[7],n.output[2]))
    if q.op_type=='Einsum' and q.input[1] in tot:
        q.input[1]=tot[q.input[1]];o=q.output[0];q.output[0]=o+'_roh';B+=[q,h.make_node('Add',[o+'_roh','bias'],[o])];continue
    B.append(q)
names=['rhythms','pitchs','lifts','articulations','slurs'];tk=[];pr=[]
for n in names+['positions']:
    B+=[h.make_node('Reshape',['out_'+n,'shm'],['f_'+n]),h.make_node('ArgMax',['f_'+n],['t_'+n],axis=0,keepdims=1),h.make_node('Softmax',['f_'+n],['p_'+n],axis=0),h.make_node('ReduceMax',['p_'+n],['w_'+n],keepdims=0),h.make_node('Reshape',['w_'+n,'shm'],['wr_'+n])];tk.append('t_'+n);pr.append('wr_'+n)
    if n!='positions':B.append(h.make_node('Reshape',['t_'+n,'sh11'],['n_'+n]))
B+=[h.make_node('Concat',tk,['zeichen'],axis=0),h.make_node('Concat',pr,['sicher'],axis=0),h.make_node('Reshape',['t_rhythms','skal'],['rs']),h.make_node('Equal',['rs','eos'],['ende']),h.make_node('Not',['ende'],['weiter']),h.make_node('Identity',['attention'],['ort'])]
vi=h.make_tensor_value_info
cin=[vi('it',T.INT64,[]),vi('ci',T.BOOL,[])]+[vi(n,T.INT64,[1,1]) for n in names]+[vi(a,T.FLOAT,[1,8,None,64]) for a,_ in self_]
cout=[vi('weiter',T.BOOL,[])]+[vi('n_'+n,T.INT64,[1,1]) for n in names]+[vi(b,T.FLOAT,[1,8,None,64]) for _,b in self_]+[vi('zeichen',T.INT64,[6]),vi('ort',T.FLOAT,[2]),vi('sicher',T.FLOAT,[6])]
used={x for n in B for x in n.input}
body=h.make_graph(B,'schritt',cin,cout,[i for i in g.initializer if i.name in used]+bi)
mi+=[i for i in g.initializer if i.name in need]+[C('trip',np.int64(608)),C('ja',np.array(True)),C('start1',np.array([[1]],np.int64)),C('start0',np.array([[0]],np.int64)),C('leer',np.zeros((1,8,0,64),np.float32))]
main.append(h.make_node('Loop',['trip','ja','start1']+['start0']*4+['leer']*16,['']*0+[f'e{i}' for i in range(21)]+['zeichenfolge','orte','sicherheit'],body=body))
G=h.make_graph(main,'decoder',[vi('context',T.FLOAT,[1,1280,512])],[vi('zeichenfolge',T.INT64,[None,6]),vi('orte',T.FLOAT,[None,2]),vi('sicherheit',T.FLOAT,[None,6])],mi)
M=h.make_model(G,opset_imports=[o for o in m.opset_import if o.domain in('','com.microsoft')],ir_version=8,producer_name='Notator (aus homr, CC BY-SA 4.0)');onnx.save(M,dst);print(len(kvn),len(self_),'ok')
