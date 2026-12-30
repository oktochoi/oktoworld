"""Intel face-reidentification-retail-0095(OpenVINO IR)를 ONNX로 옮긴다.

브라우저의 ONNX Runtime은 OpenVINO 형식을 읽지 못한다. 이 모델은 연산 종류가
열 가지뿐이라 층을 하나씩 같은 뜻의 ONNX 연산으로 바꾼다. 가중치 값은 고치지 않고
16비트로만 줄여 저장한 뒤, 실행할 때 32비트로 되돌린다.

    pip install "openvino<2025" onnx onnxruntime numpy
    python convert.py FP32.xml FP32.bin face-embedding.onnx

원본: Open Model Zoo 2023.0, Apache-2.0, Copyright (c) Intel Corporation
"""

import sys
import xml.etree.ElementTree as ET

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper


def ints(text):
    return [int(value) for value in text.split(",")]


def convert(xml_path, bin_path, out_path):
    root = ET.parse(xml_path).getroot()
    blob = open(bin_path, "rb").read()
    inputs = {}
    for edge in root.find("edges"):
        key = (edge.get("to-layer"), int(edge.get("to-port")))
        inputs[key] = edge.get("from-layer")

    nodes, weights, constants = [], [], {}

    def tensor(name, value):
        """가중치는 16비트로 저장하고 Cast로 되돌린다. 정수는 그대로 둔다."""
        if value.dtype == np.float32 and value.size > 1:
            weights.append(numpy_helper.from_array(value.astype(np.float16), f"{name}_h"))
            nodes.append(helper.make_node("Cast", [f"{name}_h"], [name], to=TensorProto.FLOAT))
        else:
            weights.append(numpy_helper.from_array(value, name))

    output = None
    for layer in root.find("layers"):
        kind, index = layer.get("type"), layer.get("id")
        data = layer.find("data")
        name = f"t{index}"
        ports = sorted(
            int(port.get("id")) for port in layer.iterfind("input/port")
        )
        sources = [inputs[(index, port)] for port in ports]
        names = [f"t{source}" for source in sources]

        if kind == "Parameter":
            shape = ints(data.get("shape"))
            graph_input = helper.make_tensor_value_info("face", TensorProto.FLOAT, shape)
            nodes.append(helper.make_node("Identity", ["face"], [name]))
        elif kind == "Const":
            dtype = {"f32": np.float32, "i64": np.int64}[data.get("element_type")]
            offset, size = int(data.get("offset")), int(data.get("size"))
            shape = ints(data.get("shape")) if data.get("shape") else []
            constants[index] = np.frombuffer(blob[offset : offset + size], dtype).reshape(shape)
            tensor(name, constants[index].copy())
        elif kind in ("Convolution", "GroupConvolution"):
            group = 1
            if kind == "GroupConvolution":
                kernel = constants[sources[1]]
                group = kernel.shape[0]
                names[1] = f"{name}_w"
                tensor(names[1], kernel.reshape((-1,) + kernel.shape[2:]).copy())
            assert data.get("auto_pad", "explicit") == "explicit"
            nodes.append(helper.make_node(
                "Conv", names, [name], group=group,
                strides=ints(data.get("strides")),
                dilations=ints(data.get("dilations")),
                pads=ints(data.get("pads_begin")) + ints(data.get("pads_end")),
            ))
        elif kind == "PReLU":
            slope = constants[sources[1]]
            names[1] = f"{name}_s"
            tensor(names[1], slope.reshape(-1, 1, 1).copy())
            nodes.append(helper.make_node("PRelu", names, [name]))
        elif kind == "AvgPool":
            nodes.append(helper.make_node(
                "AveragePool", names, [name],
                kernel_shape=ints(data.get("kernel")),
                strides=ints(data.get("strides")),
                pads=ints(data.get("pads_begin")) + ints(data.get("pads_end")),
                count_include_pad=int(data.get("exclude-pad") != "true"),
            ))
        elif kind in ("Add", "Multiply", "Sigmoid"):
            op = {"Add": "Add", "Multiply": "Mul", "Sigmoid": "Sigmoid"}[kind]
            nodes.append(helper.make_node(op, names, [name]))
        elif kind == "Result":
            output = names[0]
        else:
            raise ValueError(f"모르는 연산: {kind}")

    # 쓰지 않는 원본 가중치(묶음 합성곱, PReLU)를 뺀다.
    used = {name for node in nodes if node.op_type != "Cast" for name in node.input}
    nodes = [node for node in nodes if node.op_type != "Cast" or node.output[0] in used]
    kept = {name for node in nodes for name in node.input}
    weights = [weight for weight in weights if weight.name in kept]

    nodes.append(helper.make_node("Flatten", [output], ["embedding"]))
    graph = helper.make_graph(
        nodes, "face-reidentification-retail-0095", [graph_input],
        [helper.make_tensor_value_info("embedding", TensorProto.FLOAT, [1, 256])], weights,
    )
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 17)])
    model.ir_version = 8
    model.doc_string = (
        "Converted from Intel Open Model Zoo face-reidentification-retail-0095. "
        "Apache-2.0, Copyright (c) Intel Corporation. Format changed to ONNX, weights stored as float16."
    )
    onnx.checker.check_model(model)
    onnx.save(model, out_path)


def verify(xml_path, out_path, runs=50):
    """같은 입력에 두 실행기가 같은 벡터를 내는지 비교한다."""
    import onnxruntime
    import openvino

    # 기본값은 기기에 따라 16비트로 계산하므로 32비트로 고정한다.
    precision = {"INFERENCE_PRECISION_HINT": "f32"}
    reference = openvino.Core().compile_model(xml_path, "CPU", precision)
    session = onnxruntime.InferenceSession(out_path, providers=["CPUExecutionProvider"])
    random = np.random.default_rng(0)
    worst = 1.0
    for _ in range(runs):
        image = random.uniform(0, 255, (1, 3, 128, 128)).astype(np.float32)
        a = reference(image)[0].reshape(-1)
        b = session.run(None, {"face": image})[0].reshape(-1)
        worst = min(worst, float(a @ b / np.linalg.norm(a) / np.linalg.norm(b)))
    print(f"무작위 입력 {runs}개, 두 벡터의 코사인 유사도 최솟값 {worst:.7f}")
    assert worst > 0.999


if __name__ == "__main__":
    convert(*sys.argv[1:4])
    verify(sys.argv[1], sys.argv[3])
