import React, {useEffect, useState} from 'react';
import {
  Dimensions,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {Cluster, MapNode, engine} from '../native/engine';

// Node diameter is scaled from the engine's 0..1 radius into a pixel range that
// stays readable and tappable on the device, independent of the canvas size.
const DIAMETER_SCALE = 1800;
const MIN_DIAMETER = 132;
const MAX_DIAMETER = 320;

type Size = {width: number; height: number};

// The cluster-first knowledge map: 5-15 theme clusters drawn at the static
// positions the engine precomputed (no physics, e-ink friendly). A bigger theme
// is a bigger circle; tapping one opens it. The canvas fills the screen so the
// themes spread out and their labels are readable, not crammed into a corner.
export default function KnowledgeMap({
  onOpenCluster,
}: {
  onOpenCluster: (cluster: Cluster) => void;
}): React.JSX.Element {
  const [nodes, setNodes] = useState<MapNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [size, setSize] = useState<Size>(() => {
    const window = Dimensions.get('window');
    return {width: window.width, height: window.height};
  });

  useEffect(() => {
    let active = true;
    engine.map().then(found => {
      if (active) {
        setNodes(found);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const onLayout = (event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setSize({width, height});
  };

  if (loading) {
    return (
      <View style={styles.message}>
        <Text style={styles.messageText}>Building the map...</Text>
      </View>
    );
  }
  if (nodes.length === 0) {
    return (
      <View style={styles.message}>
        <Text style={styles.messageText}>No themes yet</Text>
      </View>
    );
  }
  return (
    <View style={styles.canvas} onLayout={onLayout} testID="superdigest-map">
      {nodes.map((node, i) => (
        <Node
          key={i}
          index={i}
          node={node}
          size={size}
          onOpenCluster={onOpenCluster}
        />
      ))}
    </View>
  );
}

function Node({
  index,
  node,
  size,
  onOpenCluster,
}: {
  index: number;
  node: MapNode;
  size: Size;
  onOpenCluster: (cluster: Cluster) => void;
}): React.JSX.Element {
  const diameter = Math.min(
    Math.max(node.radius * DIAMETER_SCALE, MIN_DIAMETER),
    MAX_DIAMETER,
  );
  return (
    <Pressable
      testID={`superdigest-cluster-${index}`}
      onPress={() => onOpenCluster(node.cluster)}
      style={[
        styles.node,
        {
          width: diameter,
          height: diameter,
          borderRadius: diameter / 2,
          left: node.x * size.width - diameter / 2,
          top: node.y * size.height - diameter / 2,
        },
      ]}>
      <Text style={styles.nodeLabel} numberOfLines={3}>
        {node.cluster.label || 'Theme'}
      </Text>
      <Text style={styles.nodeCount}>{node.cluster.members.length}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
    position: 'relative',
  },
  node: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#000000',
    backgroundColor: '#ffffff',
    padding: 10,
  },
  nodeLabel: {
    fontSize: 20,
    lineHeight: 24,
    color: '#000000',
    textAlign: 'center',
  },
  nodeCount: {fontSize: 18, color: '#555555', marginTop: 4},
  message: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32},
  messageText: {fontSize: 16, color: '#555555'},
});
